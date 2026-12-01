# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

<!-- Maintainer note (HTML comments are stripped before this file enters Claude's context):
     keep this file under 200 lines and only write what cannot be learned from the code.
     How to maintain the docs: docs/documentation.md. -->

## Project

Allusion is an Electron desktop app for artists: a library of reference images with hierarchical tags, advanced search and watched folders.

This repository is a **fork**: `origin` is `narritt/Allusion`. The original `upstream` (`allusion-app/Allusion`) has been dormant since May 2023; pushing to `upstream` is disabled. The main branch is `master`.

Decided on 2026-12-01, keep as is:
- The license is GPL-3.0 (`LICENSE`), inherited from upstream; it can't be changed to a permissive one.
- `appId` stays `com.allusion-app.allusion`, so fork builds install as an update over upstream Allusion and use the same library.
- Links to the website (`allusion-app.github.io`) and to the upstream browser extension stay: the fork has neither of its own. GitHub, bug-report and release links point to the fork.

- Current state, known bugs, tech debt: [docs/project-status.md](docs/project-status.md)
- Work plan: [docs/roadmap.md](docs/roadmap.md)
- How to maintain documentation: [docs/documentation.md](docs/documentation.md)

## Commands

The package manager is Yarn 1 (`yarn.lock`). If `yarn` is not installed, use `npx yarn@1.22.22 <command>`.

| Task | Command |
|---|---|
| Install | `yarn install --frozen-lockfile` (downloads the Electron binary; with `ELECTRON_SKIP_BINARY_DOWNLOAD=1` it doesn't, which is enough for everything below except `yarn start`) |
| All tests | `yarn test` |
| One file / one test | `yarn test tests/backend.test.ts -t "removeTags" --silent` |
| Type check | `yarn typecheck` |
| Lint (check only) | `yarn lint:check` |
| Lint with autofix | `yarn lint` (runs `--fix` and rewrites files) |
| Dev build and run | `yarn dev` (webpack --watch → `build/`), then `yarn start` |
| Release build | `yarn build`; installer: `yarn package` (→ `dist/`) |
| WASM | `yarn build:masonry`, `yarn build:exr` (needs nightly Rust, see `.claude/rules/wasm.md`) |

- Use `--silent` with Jest because `Backend` logs every operation through `console.info`.
- `yarn typecheck` passes `--skipLibCheck`. Without it, tsc reports about 27 errors in `lib.dom.d.ts` / `lib.webworker.d.ts`, because tsconfig enables both `dom` and `webworker`. These are not project errors; project sources should have 0.
- CI (`.github/workflows/test.yml`) runs `yarn typecheck`, `yarn lint:check`, `yarn test` and `yarn production` (webpack build) on the Node version from `.nvmrc`. Lint warnings don't fail CI; errors do.
- A change counts as verified when typecheck, lint and tests are clean. None of these checks launch Electron. UI behaviour is verified by a human in `yarn start`, so describe the scenario to check.

## Architecture (what one file alone won't tell you)

**Processes.** `src/main.ts` is a thin main process: windows, tray, menus, auto-update (`electron-updater`), the clip server and the IPC handlers at the bottom of the file. Almost all logic runs in the renderer. The renderer has `nodeIntegration: true` and `contextIsolation: false`, so UI code calls `fs-extra`, chokidar and child processes directly. The main process **has no database access**: when it needs data (for example, tags for the browser extension), it asks the renderer over IPC.

**Two windows, one bundle.** The main window and Quick View load the same `index.html`; Quick View adds `?preview=true` (`IS_PREVIEW_WINDOW` in `common/window.ts`). `src/renderer.tsx` then picks `RootStore.main()` or `RootStore.preview()`. Closing Quick View hides it instead of destroying it. Both windows share one IndexedDB.

**Data.** IndexedDB through Dexie:
- schema and migrations: `src/backend/config.ts`;
- storage contract: `src/api/data-storage.ts`, with DTOs in `src/api/`;
- implementation: `src/backend/backend.ts`. Despite the name "backend", it runs in the renderer.

Every write calls `notifyChange`, which makes `BackupScheduler` write a JSON auto-backup to `userData/backups`.

**State.** MobX:
- `RootStore` creates `TagStore`, `FileStore`, `LocationStore`, `UiStore`, `SearchStore`, plus `ExifIO` and `ImageLoader`;
- stores reach each other through `rootStore`;
- entities in `src/frontend/entities/Client*` wrap DTOs;
- at startup the **entire files table** is loaded into `fileStore.fileList`, and files with hidden tags are filtered out in memory.

**Saving files.** `ClientFile` watches its own fields with a MobX `reaction` and calls `fileStore.save()`. Changes are then batched (debounced) into `backend.saveFiles`. So change the entity instead of writing to the backend directly.

**Search.** The chain is `UiStore.searchCriteriaList` → `ConditionDTO[]` → `backend.searchFiles`. The first condition runs through an index (Dexie `where`); the rest run as JS lambdas. In OR mode it uses a `where…or` chain when every condition is indexable. So every operator is implemented **twice** (`filter*Where` and `filter*Lambda`), and both implementations must return the same results.

**Locations (watched folders).** Each `ClientLocation` starts its own `folderWatcher.worker.ts` (chokidar via comlink).
- At startup `LocationStore.watchLocations()` rescans every location in full and compares the result with the database.
- It treats "a file disappeared + a file appeared" as a move or rename, so tags are kept. It matches by `ino`, or, failing that, by width, height and creation date.
- After the first scan the worker only sends add and remove events.

**Images.** `ImageLoader` picks a handler by file extension (`FormatHandlers`):
- web formats and PSD are processed in workers with OffscreenCanvas;
- TIFF uses UTIF;
- EXR uses WASM;
- KRA uses the thumbnail embedded in the zip.

Thumbnails live in `<temp>/Allusion/thumbnails`. `common/ExifIO.ts` keeps a long-running exiftool process (`resources/exiftool`, shipped as extraResources). It reads tags from files and writes them back (`HierarchicalSubject` + `Subject`/`Keywords`).

**Gallery.** Grid and both Masonry modes render through `MasonryRenderer`. The layout is computed by a WASM module (`wasm/packages/masonry`) in a worker that shares the main thread's `WebAssembly.Memory` through SharedArrayBuffer. That requires COOP/COEP headers, set in `onHeadersReceived` in `main.ts` and in a meta tag in `src/index.html`. Do not remove them. List mode is `ListGallery`, built on react-window.

**IPC.** All channels are constants and message types in `src/ipc/messages.ts`. Typed wrappers: `RendererMessenger` (`src/ipc/renderer.ts`) and `MainMessenger` (`src/ipc/main.ts`). How to add a channel: `.claude/rules/ipc.md`.

**Clip server and extension.** `src/clipper/server.ts` runs an HTTP server on `localhost:5454` for the browser extension. The extension itself is in `src/clipper/web-extension`; it is Manifest V2 and is not part of the webpack build. The server saves the image to the import folder. If the main window is closed, it queues the entry in `userData/importQueue.txt`.

**Settings outside the database.**
- Renderer: `localStorage`; keys are scattered across stores and components.
- Main: JSON files in `userData`: `preferences.json`, `windowState.json`, `clipPreferences.json`.

**UI.** `widgets/` is an in-house component library. It is meant to be standalone and must not import from `src/`; the one existing violation is `widgets/MultiSplit/MultiSplitPane.tsx`. Styles are SCSS in `resources/style/`, with `src/style.scss` as the entry point. Built-in themes are in `resources/themes/`.

## Gotchas

- Jest mirrors the webpack aliases, stubs styles and images, and replaces `electron` with a no-op IPC stub (`moduleNameMapper` in `jest.config.js`). Modules that create workers with `new URL(..., import.meta.url)` still **can't be loaded in Jest**: ts-jest compiles to CommonJS, where `import.meta` is a type error. That rules out `entities/Location` and everything importing it, including `LocationStore` and `RootStore`.
- MobX is configured with `observableRequiresReaction`: reading an observable outside a reaction or action produces a warning. In async code read through `runInAction(() => …)`, as the rest of the project does.
- `retainArray` from `common/core.ts` filters an array **in place**. Calling it on a copy (`slice()`) does nothing.
- `thumbnailPath` may end with a `?v=1` cache-busting suffix. Strip it before any filesystem operation.
- The auto-update source is `build.publish` in `package.json` (the fork's GitHub releases). `dev-app-update.yml` must match it: it is used only when running unpackaged.
- `resources/exiftool/` is vendored Perl exiftool: do not edit or search it.
- `wasm/packages/` holds committed WASM build output: never edit it by hand, only rebuild.

## Documentation upkeep

Update the docs in the same change as the code. This is a short version; the full rules are in [docs/documentation.md](docs/documentation.md).

- Fixed a known issue or finished a roadmap item → update `docs/project-status.md` and tick the item in `docs/roadmap.md`.
- Changed a command, an architectural flow or a convention described here or in `.claude/rules/` → update that text.
- Found a non-obvious trap, or the user had to correct the same mistake twice → add one line to "Gotchas" or to the matching rule file.
- Read `docs/documentation.md` before creating a new doc file or restructuring existing ones.
