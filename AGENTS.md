# Alloy agent guide

`alloy init` wrote this file for coding agents. Read it before you change the code of this project.

## What Alloy is

Alloy is a strict superset of Luau: every Luau program is also an Alloy program. The compiler turns each `.aly` file into plain Luau, and each statement keeps its line. A Luau error or a stack trace therefore points at the right Alloy line. An `.alx` file is Alloy with markup in it, the way JSX sits in TypeScript.

Edit the `.aly` and `.alx` sources. Do not edit the Luau that the build writes.

## Layout

`alloy.toml` sets the layout of this project:

- `src` holds the sources: `src/client`, `src/server`, and `src/shared`.
- `build` holds the Luau that `alloy build` writes. Git ignores it.
- `assets` holds binary assets (`.rbxmx` models) that Rojo mounts directly.
- `tests` holds the specs that `alloy test` writes.
- The Luau configuration, `.config.luau` or `.luaurc`, sets the language mode and the aliases.
- `wally.toml` lists the packages that land in `Packages`.

The `[mount]` table says where each folder lands in the DataModel:

```toml
[mount]
client = ["src/client", "@game/StarterPlayer/StarterPlayerScripts/TS"]
server = ["src/server", "@game/ServerScriptService/TS"]
shared = ["src/shared", "@game/ReplicatedStorage/TS"]
types = ["src/types", "@game/ReplicatedStorage/TS-types"]
pkg = ["Packages", "@game/ReplicatedStorage/Packages"]
vdr = ["vendor", "@game/ReplicatedStorage/Vendor"]
internalassets = ["assets", "@game/ReplicatedStorage/TS/internalassets"]
```

`alloy doc config` explains each key of `alloy.toml`.

## Commands

- `alloy build` compiles every source to Luau under `build`. `alloy build -W` builds again after each change.
- `alloy check` compiles every source and writes nothing. It reports the errors and the lints.
- `alloy flux` runs the full analysis: the compile, the type check of luau-lsp, and the lints. Run it before you finish a change. `alloy flux --fix` applies the rewrites that keep the program the same.
- `alloy fmt` formats the sources in place. `alloy fmt --check` writes nothing and fails when a file would change.
- `alloy test --run` writes a lest spec for each `@test` function, then runs the suite.
- `alloy doc <topic>` explains a keyword, an operator, a lint, or an article.

## Build pipeline

The game is built in three steps:

1. `alloy build` writes the **ship** artifact to `build/`. Alloy rewrites every `@alias` require to its `@game/...` instance path, and private methods land on the struct, which Forge needs at runtime (the `check` artifact keeps them in a separate `__private` table, so Forge reports "writes no Start method").
2. `darklua process build dist --config .darklua.json` minifies and appends `--!native` / `--!optimize 2`. It does not bundle, because darklua cannot resolve `@game`.
3. `rojo build build.project.json` (or `rojo serve`) reads `.alloy/dist.project.json`, which mounts `dist/` plus `packages/`, `vendor/`, `assets/` and the runtime.

Every source that requires through an `@alias` must be an `.aly` file, since only Alloy rewrites the alias. A `.luau` file in `src` is copied as is, so keep it free of `@alias` requires (the Blink output is one).

`.config.luau` holds the source aliases (`./src/...`) for alloy and luau-lsp. `.luaurc` is no longer read by the build.

For development, `node scripts/dev-pipeline.js` (or `scriptsdev.cmd`) runs `alloy build`, keeps it watching, runs darklua on each rebuild, and serves the dist project with `rojo serve`.

`alloy flux` currently reports `UnknownModule: "@roblox-packages/forge"` — an Alloy `flux` limitation with ember packages. `alloy build` and `alloy check` are unaffected; use them as the gate.

## Style

Alloy code must read as Alloy, not as Luau with Alloy syntax. Each rule below is one instruction. Where an example helps, the `before` block shows the old form, and the `after` block shows the form to write. The examples follow the lints, so a name that never changes is a `const`.

`alloy fmt` sets the layout, and `alloy flux` reports what a lint can see. `alloy doc lints` lists the lints of the `style` group.

### File kinds

- `x.aly` is a module. The build writes it as `x.luau`.
- `x.alx` is a module with markup in it. The build writes it as `x.luau` too.
- `x.d.aly` holds declarations. The build writes no output for it.

### Syntax

Construct with `new`. Write `new Vector3(x, y, z)`, never `Vector3.new(x, y, z)`.

Use `?.` and `??` for a value that can be nil. Use `is` for a type test. Use `->` for a child lookup. Write an empty return type as `-> ()`. Use `@cfg(client)` and `@cfg(server)`, not `RunService:IsClient()` checks.

### Networking

Use the `remote` keyword. Do not call `Instance.new("RemoteEvent")`.

## Look things up

`alloy doc` lists every topic: the articles, the keywords, the operators, the std, and the lints. `alloy doc <topic>` prints one topic, for example `alloy doc match`, `alloy doc ?.`, or `alloy doc style`.

`alloy mcp` serves the same docs over MCP. Its tools are `search_docs`, `read_doc`, `list_topics`, and `style_guide`.
