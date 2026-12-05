-- Alloy + luau-lsp read this (it wins over .luaurc). Source paths.
return {
    luau = {
        languagemode = "strict",
        aliases = {
            alloy = "./build/alloy",
            shared = "./src/shared",
            server = "./src/server",
            client = "./src/client",
            types = "./src/types",
            pkg = "./packages/roblox",
            vdr = "./vendor",
            ["roblox-packages"] = "./packages/roblox",
        },
    },
}
