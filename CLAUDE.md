# CLAUDE.md

Guidance for Claude Code in this repository.

<!-- Maintainer note (HTML comments are stripped before loading): keep this file under 200 lines
     and write only what the code doesn't show. Docs rules: docs/documentation.md. -->

## Project

Allusion is an Electron desktop app for artists: a library of reference images with hierarchical tags, advanced search and watched folders.

This is a **fork**. `origin` is `narritt/Allusion`. `upstream` (`allusion-app/Allusion`) has been dormant since May 2023; pushing to it is disabled. Main branch: `master`.

Decided on 2026-12-01, keep as is:
- License: GPL-3.0, inherited from upstream; it can't become permissive.
- `appId` stays `com.allusion-app.allusion`, so fork builds install over upstream Allusion and use its library.
- Website (`allusion-app.github.io`) and browser extension links stay upstream: the fork has neither. GitHub, bug-report and release links point to the fork.

- State, bugs, debt: [docs/project-status.md](docs/project-status.md)
- Plan: [docs/roadmap.md](docs/roadmap.md)
- Docs rules: [docs/documentation.md](docs/documentation.md)

## Commands

Yarn 1. If `yarn` isn't installed: `npx yarn@1.22.22 <command>`.

| Task | Command |
|---|---|
| Install | `yarn install --frozen-lockfile`. `ELECTRON_SKIP_BINARY_DOWNLOAD=1` skips Electron; then everything but `yarn start` works |
| Tests | `yarn test` |
| One test | `yarn test tests/backend.test.ts -t "removeTags" --silent` |
| Types | `yarn typecheck` |
| Lint | `yarn lint:check`; `yarn lint` also fixes files |
| Run | `yarn dev` (webpack watch → `build/`), then `yarn start` |
| Release | `yarn build`; installer: `yarn package` (→ `dist/`) |
| WASM | `yarn build:masonry`, `yarn build:exr` (nightly Rust, see `.claude/rules/wasm.md`) |

- Use `--silent`: `Backend` logs every operation with `console.info`.
- `yarn typecheck` uses `--skipLibCheck`: tsconfig enables both `dom` and `webworker`, which gives ~27 errors in lib files. Project sources must have 0.
- CI (`.github/workflows/test.yml`) runs typecheck, lint, tests and `yarn production` on Node from `.nvmrc`. Lint errors fail CI, warnings don't.
- Verified = typecheck, lint and tests are clean. None of them start Electron. A human checks UI in `yarn start`: describe what to check.

## Architecture

**Processes.** `src/main.ts` is thin: windows, tray, menus, auto-update, clip server, IPC handlers at the end. Almost all logic is in the renderer, which has `nodeIntegration: true` and `contextIsolation: false`: UI code calls `fs-extra`, chokidar and child processes directly. Main **can't access the database**; it asks the renderer over IPC (e.g. tags for the extension).

**Two windows, one bundle.** The main window and Quick View load the same `index.html`. Quick View adds `?preview=true` (`IS_PREVIEW_WINDOW` in `common/window.ts`), and `src/renderer.tsx` picks `RootStore.main()` or `RootStore.preview()`. Closing Quick View only hides it. Both share one IndexedDB.

**Data.** IndexedDB via Dexie. Schema and migrations: `src/backend/config.ts`. Contract: `src/api/data-storage.ts`, DTOs in `src/api/`. Implementation: `src/backend/backend.ts` (runs in the renderer despite the name). Every write calls `notifyChange`, and `BackupScheduler` writes a JSON auto-backup to `userData/backups`. Restore and clear first write `before-restore.json` / `before-clear.json` there; a failed restore rolls back.

**State.** MobX. `RootStore` creates `TagStore`, `FileStore`, `LocationStore`, `UiStore`, `SearchStore`, `ExifIO` and `ImageLoader`. Stores reach each other through `rootStore`. `src/frontend/entities/Client*` wrap DTOs. On startup the **whole files table** goes into `fileStore.fileList`; files with hidden tags are filtered in memory.

**Saving files.** A `reaction` in `ClientFile` calls `fileStore.save()`, which batches (debounces) into `backend.saveFiles`. Change the entity, don't write to the backend. When the main window closes, main asks the renderer to flush pending saves (`SAVE_BEFORE_CLOSE`, 5 s timeout); `app.exit()` (relaunch) skips this.

**Search.** `UiStore.searchCriteriaList` → `ConditionDTO[]` → `backend.searchFiles`. The first condition uses an index (Dexie `where`); the rest run as JS lambdas. OR mode uses a `where…or` chain if every condition is indexable. So each operator exists **twice** (`filter*Where`, `filter*Lambda`), and both must return the same results.

**Locations (watched folders).** Each `ClientLocation` runs its own `folderWatcher.worker.ts` (chokidar via comlink).
- On startup `LocationStore.watchLocations()` rescans every location and compares it with the database. It starts after the first images have loaded (10 s at most) and exiftool runs.
- "A file disappeared + a file appeared" counts as a move, so tags are kept. Files are matched by `ino`, else by width, height and creation date. Get an `ino` with `getExactIno()` (`common/fs.ts`): as a JS number it's rounded on Windows. The startup scan updates changed ones.
- After that the worker sends only add and remove events.

**Images.** `ImageLoader` picks a handler by extension (`FormatHandlers`): web formats and PSD in workers with OffscreenCanvas, TIFF via UTIF, EXR via WASM, KRA via its embedded thumbnail. Thumbnails: `<temp>/Allusion/thumbnails`. `common/ExifIO.ts` keeps one exiftool process running (`resources/exiftool`, shipped as extraResources) to read and write tags (`HierarchicalSubject`, `Subject`/`Keywords`).

**Gallery.** Grid and both Masonry modes use `MasonryRenderer`. The layout comes from WASM (`wasm/packages/masonry`) in a worker that shares the main thread's `WebAssembly.Memory` via SharedArrayBuffer. That needs the COOP/COEP headers (`onHeadersReceived` in `main.ts`, meta tag in `src/index.html`): don't remove them. List mode: `ListGallery` (react-window).

**IPC.** Channels and message types: `src/ipc/messages.ts`. Typed wrappers: `RendererMessenger` (`src/ipc/renderer.ts`), `MainMessenger` (`src/ipc/main.ts`). Adding a channel: `.claude/rules/ipc.md`.

**Clip server.** `src/clipper/server.ts`: HTTP on `localhost:5454` for the browser extension (`src/clipper/web-extension`, Manifest V2, not in the webpack build). It saves images to the import folder. If the main window is closed, it queues entries in `userData/importQueue.txt`.

**Settings outside the database.** Renderer: `localStorage`, keys scattered across stores and components. Main: `preferences.json`, `windowState.json`, `clipPreferences.json` in `userData`.

**UI.** `widgets/` is an in-house component library and must not import from `src/` (one violation: `widgets/MultiSplit/MultiSplitPane.tsx`). Styles: SCSS in `resources/style/`, entry point `src/style.scss`. Built-in themes: `resources/themes/`.

## Gotchas

- Jest maps the webpack aliases, stubs styles and images, and replaces `electron` with a no-op stub (`moduleNameMapper` in `jest.config.js`), and compiles with `esModuleInterop` so `import fse from 'fs-extra'` works. It also deletes the global `structuredClone`: Node's version clones Dates from another realm, and fake-indexeddb then doesn't index them (`tests/setup/indexeddb.js`). It **can't load** modules that create workers via `new URL(..., import.meta.url)`: ts-jest outputs CommonJS. That rules out `entities/Location` and its importers, including `LocationStore` and `RootStore`.
- MobX is configured with `observableRequiresReaction` (`RootStore.ts`): reading an observable outside a reaction or action warns. In async code and event handlers, read inside `runInAction(() => …)`.
- `retainArray` (`common/core.ts`) filters **in place**; on a `slice()` copy it does nothing.
- `thumbnailPath` may end with `?v=1`. Strip it before touching the filesystem.
- For small images and GIFs, `thumbnailPath` is the **original image**. Never write, move or delete it: use `getThumbnailPath()`.
- Auto-update source: `build.publish` in `package.json`. `dev-app-update.yml` must match it (used only unpackaged).
- A production build (`yarn production`, `yarn build`) only works packaged: it looks for `resources` two levels up. Run locally from `yarn dev`.
- `yarn start` keeps data in `%APPDATA%\Electron`, not `%APPDATA%\Allusion`, so the dev run has its own empty library.
- `resources/exiftool/` is vendored exiftool: don't edit or search it.
- `wasm/packages/` is committed build output: rebuild, never edit by hand.

## Documentation upkeep

Docs change in the same commit as the code. Full rules: [docs/documentation.md](docs/documentation.md).

- Fixed a known issue or finished a roadmap item → update `docs/project-status.md`, tick the item in `docs/roadmap.md`.
- Changed a command, flow or convention described here or in `.claude/rules/` → update that text.
- Found a non-obvious trap, or got the same correction twice → one line in "Gotchas" or in the matching rule.
- Write as briefly as possible, in plain English.
- Read `docs/documentation.md` before adding a doc file or restructuring docs.
