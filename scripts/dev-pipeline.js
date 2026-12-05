/**
 * Dev pipeline: alloy build -> larvae process -> rojo serve.
 *
 *   1. `alloy build` once, then keep it running with `--watch`.
 *   2. `larvae process` once, then keep it running with `--watch`. larvae
 *      reads `build/` and writes `dist/` (see larvae.toml): it strips
 *      comments, folds constants, and adds the `--!native` /
 *      `--!optimize 2` headers. alloy's ship artifact already writes
 *      `@game/...` instance-path requires, so nothing is bundled.
 *      larvae caches by content hash, so a rebuild only reprocesses the
 *      files that changed, and its watcher removes the outputs of deleted
 *      sources.
 *   3. larvae derives `.larvae/build.project.json` from alloy's
 *      `.alloy/build.project.json`, pointed at `dist/` instead of `build/`.
 *   4. `rojo serve ./build.project.json` (which mounts that derived project).
 *
 * larvae writes no empty folders, so a mount whose source folder has no
 * code yet (src/types) would make Rojo fail. Every `$path` of the derived
 * project that is missing is created as an empty folder before Rojo starts.
 *
 * Rojo stays RUNNING across rebuilds and picks up `dist/` changes. If it
 * crashes, it restarts. On Windows we kill the whole process tree,
 * otherwise the `shell: true` cmd.exe wrapper orphans the child and holds
 * the port.
 */

const { spawn, execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DIST_DIR = path.join(ROOT, "dist");
const LARVAE_PROJECT = path.join(ROOT, ".larvae", "build.project.json");
const ROJO_RETRY_MS = 1500;

let rojoProcess = null;
const watchers = [];
let shuttingDown = false;

function spawnProc(cmd, args) {
	return spawn(cmd, args, {
		cwd: ROOT,
		stdio: "inherit",
		shell: process.platform === "win32",
	});
}

/** Run a command and resolve with its exit code. */
function runCmd(cmd, args) {
	return new Promise((resolve) => {
		const proc = spawnProc(cmd, args);
		proc.on("exit", (code) => resolve(code ?? 1));
		proc.on("error", () => resolve(1));
	});
}

/** Kill a process and its entire child tree (Windows-safe). */
function killTree(proc) {
	return new Promise((resolve) => {
		if (!proc || proc.exitCode !== null || proc.signalCode) return resolve();
		let settled = false;
		const done = () => {
			if (!settled) {
				settled = true;
				resolve();
			}
		};
		proc.once("exit", done);
		try {
			if (process.platform === "win32") {
				execSync(`taskkill /pid ${proc.pid} /T /F`, { stdio: "ignore" });
			} else {
				proc.kill("SIGTERM");
			}
		} catch {
			// process may have already exited
		}
		setTimeout(done, 3000);
	});
}

/** Create every missing `$path` under dist/ that the derived project mounts. */
function ensureDistMounts() {
	if (!fs.existsSync(LARVAE_PROJECT)) return;
	let project;
	try {
		project = JSON.parse(fs.readFileSync(LARVAE_PROJECT, "utf8"));
	} catch {
		return;
	}
	const base = path.dirname(LARVAE_PROJECT);
	const stack = [project.tree];
	while (stack.length > 0) {
		const node = stack.pop();
		if (!node || typeof node !== "object") continue;
		for (const [key, value] of Object.entries(node)) {
			if (key === "$path" && typeof value === "string") {
				const full = path.resolve(base, value);
				const inDist = !path.relative(DIST_DIR, full).startsWith("..");
				if (inDist && !path.extname(full) && !fs.existsSync(full)) {
					fs.mkdirSync(full, { recursive: true });
				}
			} else if (!key.startsWith("$")) {
				stack.push(value);
			}
		}
	}
}

function startRojo() {
	if (rojoProcess || shuttingDown) return;
	ensureDistMounts();

	console.log("[pipeline] Starting rojo serve...");
	rojoProcess = spawnProc("rojo", ["serve", "./build.project.json"]);

	rojoProcess.on("exit", (code, signal) => {
		rojoProcess = null;
		if (shuttingDown) return;
		console.log(`[pipeline] Rojo exited (code ${code}, signal ${signal}). Restarting...`);
		setTimeout(startRojo, ROJO_RETRY_MS);
	});

	rojoProcess.on("error", (err) => {
		console.error("[pipeline] Failed to spawn rojo:", err.message);
		process.exit(1);
	});
}

/** Spawn a long-running watcher; if it dies, the whole pipeline stops. */
function startWatcher(name, cmd, args) {
	console.log(`[pipeline] Starting ${name}...`);
	const proc = spawnProc(cmd, args);
	watchers.push(proc);
	proc.on("exit", (code, signal) => {
		if (shuttingDown) return;
		console.error(`[pipeline] ${name} exited (code ${code}, signal ${signal})`);
		shutdown();
	});
}

function shutdown() {
	if (shuttingDown) return;
	shuttingDown = true;
	for (const proc of watchers) killTree(proc);
	if (rojoProcess) killTree(rojoProcess);
	setTimeout(() => process.exit(0), 300);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

(async function main() {
	console.log("[pipeline] Initial alloy build...");
	if ((await runCmd("alloy", ["build"])) !== 0) {
		console.error("[pipeline] alloy build failed");
		process.exit(1);
	}
	console.log("[pipeline] Initial larvae pass...");
	if ((await runCmd("larvae", ["process"])) !== 0) {
		console.error("[pipeline] larvae process failed");
		process.exit(1);
	}
	startRojo();
	startWatcher("alloy build --watch", "alloy", ["build", "--watch"]);
	startWatcher("larvae process --watch", "larvae", ["process", "--watch"]);
})();
