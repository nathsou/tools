# Tools

A collection of web-based tools by [nathsou](https://github.com/nathsou). The site is static, with a home page at `/` and each tool at its own route.

The home page is a single drop target. Drop, paste or choose a file or folder and it suggests what to do next: encrypt or send a regular file, decrypt an `.age` file, unlock a vault folder, or create a vault. The chosen tool opens in a new tab and receives the file directly from the home tab through `postMessage` (same origin only), so nothing is uploaded. Every page shares a top bar with a command palette (**⌘/Ctrl K**) for jumping straight to an action, such as *Receive a file* or *Make a key pair*.

| Tool | Route | Description |
| --- | --- | --- |
| [Drop](drop/README.md) | `/drop/` | Private, encrypted file transfers directly between two browsers, with manual or optional Cloudflare pairing. |
| [Crypte](crypte/README.md) | `/crypte/` | A local Cryptomator and UVF vault manager with verified migration between formats, creation, file management, media previews/conversion, text editing, age file encryption and passkey unlock. |
| [Age](age/README.md) | `/age/` | Single-file encryption in the standard [age](https://age-encryption.org) format, with passphrases or X25519 public keys. |

## Development

Node and Bun are pinned in `mise.toml`; no other toolchain is required.

```sh
mise trust
mise install
mise exec -- bun install --frozen-lockfile
mise run dev
```

Open **http://localhost:5173/** for the tools index, **http://localhost:5173/crypte/** for Crypte, **http://localhost:5173/drop/** for Drop, or **http://localhost:5173/age/** for Age.

```sh
mise run check
mise run test
mise run build
mise run preview
```

The production preview is **http://localhost:4173/**. Build output is in `dist/`.

For browser regression tests, install Chromium through the mise-managed Playwright CLI, then run the suite:

```sh
mise exec -- bunx playwright install chromium
mise run e2e
```

For browser-free Cryptomator → UVF conversion, run `bun run convert:uvf <source-vault> <new-uvf-directory>`. See the [on-disk conversion guide](crypte/README.md#convert-on-disk-with-bun) for passwords, preflight and verification.

## Static hosting

Serve the contents of `dist/` over HTTPS. No backend is needed for Crypte, Age or Drop’s manual pairing. Drop optionally supports automatic pairing using the [Cloudflare Worker setup](drop/README.md#cloudflare-automatic-pairing); file transfers still go directly between browsers. Relative asset URLs support hosting at a domain root or a project subdirectory, such as `/tools/` on GitHub Pages. Preserve each tool’s directory and serve its `index.html` when visiting `/crypte/`, `/drop/` or `/age/`; do not rewrite all requests to the root index. GitHub Pages must serve the **built output**, not the TypeScript source files.

Crypte's manifest, offline cache, media endpoints, and service worker live within its route. Other tools do not inherit its worker. A small root worker retires the former root-scoped Crypte cache when upgrading an existing installation. Vault contents and passwords are not uploaded or stored in the offline cache. All code hosted on this origin should be trusted: browser storage and file permissions belong to the origin.

The included workflow checks types, runs unit tests, and builds the site on pushes to `main` and pull requests. Successful builds on `main` deploy `dist/` to GitHub Pages. Pull requests only run checks. The workflow can also be run manually.

Published site: [Tools](https://nathsou.github.io/tools/) · [Crypte](https://nathsou.github.io/tools/crypte/).

## Layout

- `index.html`, `src/home/`: home page, file detection and actions.
- `src/theme.css`: shared colours, type, top bar, buttons, fields and layout for every page.
- `src/shell/palette.ts`: the command palette. `src/lib/handoff.ts`: hands a dropped file or folder to the tool tab that opens it, and reads `?mode=` intents.
- `drop/index.html`, `src/drop/`: dependency-free direct file sharing; `drop/README.md`: usage, privacy and hosting guide.
- `age/index.html`, `src/age/`: single-file age encryption; `age/README.md`: usage and security notes. `src/lib/age.ts` implements the age format and is shared with Crypte.
- `cloudflare/`: optional Drop signaling Worker and deployment configuration.
- `crypte/index.html`: Crypte entry point; `crypte/README.md`: app documentation.
- `src/App.svelte`, `src/components/`, and `src/lib/`: Crypte UI and vault implementation.
- `public/crypte/`: Crypte icon and install manifest.
- `vite.config.ts`: multi-page build and scoped offline asset manifest.
- `tests/` and `scripts/`: synthetic fixtures, crypto reference checks, browser tests and inspection scripts.

To add a tool, give it a directory with an `index.html`, add that entry to Vite's build inputs, and add a tile and any actions to the home page (`index.html`, `src/home/main.ts`) and its commands to `src/shell/palette.ts`. Scope any new service worker to that tool's route.

See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md) for project and third-party licensing.
