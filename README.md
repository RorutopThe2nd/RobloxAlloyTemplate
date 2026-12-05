# RobloxAlloyTemplate

A Roblox game template written in [Alloy](https://github.com/alloy-luau), a strict superset of Luau. It comes with:

- **alloy/forge** for providers (services and controllers with lifecycles and dependencies).
- **[larvae](https://github.com/larvae-luau/larvae)** to process the compiled Luau before it ships (strips comments, folds constants, adds `--!native` / `--!optimize 2`).
- **Rojo** to sync the result into Roblox Studio.
- A one-command dev pipeline: `scripts\dev.cmd`.

## Prerequisites

Install these and make sure each one is on your `PATH`:

| Tool | Used for | Tested with |
| --- | --- | --- |
| [Rokit](https://github.com/rojo-rbx/rokit) | Installs Rojo and larvae at the versions in `rokit.toml` | 1.2.0 |
| Alloy (`alloy`) | Compiles `src/` to Luau | 0.2.0-rc.8 |
| [ember](https://emberpm.dev/docs) (`embr`) | Installs packages from `ember.toml` | 1.0.0-rc.9 |
| [Node.js](https://nodejs.org) | Runs the dev pipeline script | 24 |
| Roblox Studio + the [Rojo plugin](https://rojo.space/docs/v7/getting-started/installation/) | Receives the synced game | |

## Setup

1. **Copy the template.** Clone it, or use it as a GitHub template, into a folder named after your game.

2. **Rename the project.** Replace `RobloxAlloyTemplate` with your game's name in:
   - `alloy.toml` (`[project] name`)
   - `build.project.json`

   Alloy rewrites `default.project.json` and `.alloy/build.project.json` from `alloy.toml` on the next build.

3. **Install the toolchain.** Rokit asks you to trust a tool before it installs it the first time, so trust larvae first:

   ```sh
   rokit trust larvae-luau/larvae
   rokit install
   ```

4. **Install the packages.** This puts alloy/forge in `packages/roblox`:

   ```sh
   embr install
   ```

5. **Check that it builds:**

   ```sh
   alloy build
   alloy check
   ```

## Develop

Start the dev pipeline:

```sh
scripts\dev.cmd
```

On macOS or Linux, run `node scripts/dev-pipeline.js` instead.

The pipeline:

1. Runs `alloy build`, which compiles `src/` into `build/`.
2. Runs `larvae process`, which turns `build/` into `dist/` and writes `.larvae/build.project.json`, a Rojo project that points at `dist/`.
3. Starts `rojo serve` on `build.project.json`.
4. Keeps `alloy build --watch` and `larvae process --watch` running, so each save flows through to Studio.

In Studio, open the Rojo plugin and click **Connect** (the default is `localhost:34872`). Press `Ctrl+C` in the terminal to stop the pipeline.

You should see `ExampleService started` and `ExampleController started` in the output when you play.

## Project layout

```
src/
  client/              -> StarterPlayer.StarterPlayerScripts.TS
    main.client.aly      boots Forge with the client providers
    Providers/           controllers (ExampleController.aly)
  server/              -> ServerScriptService.TS
    main.server.aly      boots Forge with the server providers
    Providers/           services (ExampleService.aly)
  shared/              -> ReplicatedStorage.TS
    forge.aly            re-exports Forge, Lifecycle and Provider
  types/               -> ReplicatedStorage.TS-types
assets/                -> ReplicatedStorage.TS.internalassets (.rbxmx models)
vendor/                -> ReplicatedStorage.Vendor
packages/roblox/       -> ReplicatedStorage.Packages (installed by ember, not committed)
```

`alloy.toml`'s `[mount]` table defines where each folder lands. The aliases in `.config.luau` (`@shared`, `@client`, `@server`, `@types`, ...) match it.

Generated folders, all ignored by git: `build/` (Alloy output), `dist/` and `.larvae/` (larvae output), and `packages/` (ember).

## Add a provider

Create a file in `src/server/Providers` (or `src/client/Providers`). Forge loads every module in that folder and uses its **default export**, which must be an instance of a struct marked `@Provider`:

```lua
import { Lifecycle, Provider } from '@shared/forge'

export struct MyService
end

@Provider({ lifecycles = [ Lifecycle.Start ] })
impl MyService
	private function Start(self) -> ()
		print('MyService started')
	end
end

export default new MyService {}
```

Without the `export default` line, Forge fails at startup with `BadArgument: MyService carries no @Provider; mark the struct of its default export`.

## Commands

| Command | What it does |
| --- | --- |
| `scripts\dev.cmd` | Build, watch, and serve to Studio |
| `alloy build` | Compile `src/` to `build/` |
| `alloy check` | Compile without writing; report errors and lints |
| `alloy flux` | Full analysis: compile, luau-lsp type check, lints |
| `alloy fmt` | Format the sources in place |
| `larvae process` | Turn `build/` into `dist/` |
| `rojo build build.project.json -o game.rbxl` | Build a place file from `dist/` (run `alloy build` and `larvae process` first) |
| `embr add <scope/name>` then `embr install` | Add a package |

For a bare `rojo build`, every mounted `dist/` folder must exist. larvae doesn't write empty folders, so an empty `src/types` leaves `dist/types` missing. The dev pipeline creates those folders for you; otherwise, create them yourself or add a file to the source folder.

## Further reading

- `AGENTS.md`: the Alloy style rules and how the build pipeline works, written for coding agents and useful for people too.
- `alloy doc <topic>`: Alloy's built-in docs, for example `alloy doc match`.
- `larvae.toml` and the [larvae configuration docs](https://larvae-luau.github.io/docs/reference/configuration).
