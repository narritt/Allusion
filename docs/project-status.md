# Project status

> Snapshot of **2026-12-01**, after roadmap phase 0. Apart from phase 0, the code is upstream's last commit `631cfb5` (2023-05-30).
> When you fix a problem, delete it here and tick its item in [roadmap.md](roadmap.md). Conventions: [documentation.md](documentation.md).

## Summary

Mature feature set, strict typing, no lint errors. The hard parts are well optimized: WASM layout, workers, virtualization.

Weak spots:
- upstream stopped in 2023; the fork has just started;
- Electron is long out of support;
- renderer code has full Node access;
- saving, backup restore and IPC have known bugs;
- few tests.

Overall: about **5/10**.

## Features

- **Locations**: watched folders (chokidar). Moves and renames keep tags; subfolders can be excluded.
- **Tags**: hierarchical, with colors and hiding. Merge, drag-and-drop, read and write file metadata via exiftool (`HierarchicalSubject`, `Subject`, `Keywords`).
- **Search**: advanced (AND/OR over strings, numbers, dates, tags), saved searches.
- **Views**: Grid, Masonry (vertical, horizontal), List, slide mode with zoom, a separate Quick View window.
- **Formats**: web formats, TIFF, PSD, EXR, KRA (embedded thumbnail), ICO.
- **Clip server** for the browser extension; images clipped while the app is closed are imported on next start.
- **Maintenance**: auto-backups (6 rotating, daily, weekly), database export and import, auto-update, themes, remappable hotkeys.

## Stack

| Component | Version | Status |
|---|---|---|
| App | 1.0.0-rc.10 | — |
| Electron | 21.3.0 | unsupported since 2023 (Chromium 106) |
| electron-builder / electron-updater | 23.6 / 5.3 | outdated; the updater has a high advisory |
| TypeScript | 4.9 | legacy MobX decorators |
| React / MobX | 18.2 / 6.8 | current majors |
| Dexie | 3.2 | — |
| webpack / Jest | 5 / 29 | — |
| Rust → WASM | `nightly-2022-02-24` (masonry), `stable-2022-02-24` = 1.59 (exr-decoder); wasm-bindgen 0.2.80 | pinned per crate in `rust-toolchain.toml`, from 2022 |
| Node | 24 in CI (`.nvmrc`), `>=22` required (`engines`) | — |

Size: ~25k lines of TS/TSX (10.2k `.ts`, 14.6k `.tsx`), ~1.5k lines of Rust.

## Check results (2026-12-01, Node 24)

| Check | Result |
|---|---|
| `yarn test` | 6 files, 41 tests, all pass (2026-12-02) |
| `yarn typecheck` | 0 errors (with `--skipLibCheck`; without it, 27 errors in lib declarations from `dom` + `webworker`) |
| `yarn lint:check` | 0 errors, 27 warnings (15 `no-unnecessary-condition`, 11 `no-non-null-assertion`, 1 `exhaustive-deps`) |
| `yarn production` | builds; one expected warning: `fsevents` missing (optional, macOS only) |
| `yarn audit` | runtime: 14 advisories (Electron, electron-updater, ag-psd, others); with dev dependencies: 564 (23 critical, 341 high) |

## Known bugs

Found by reading code, not reproduced.


- [Tag.ts:50-57](../src/frontend/entities/Tag.ts#L50-L57): tags save through a `reaction` with a 500 ms delay, and `TagStore.save` doesn't await or catch `backend.saveTag`. Tag edits in the last 500 ms before closing are lost; a failed save is an unhandled rejection. Files don't have this problem any more (`FileStore.flushSaves`).
- [backup-scheduler.ts:113-125](../src/backend/backup-scheduler.ts#L113-L125): restore deletes the database without `await` and without a safety copy. A corrupt backup leaves the library empty.
- [backend.ts:262-265](../src/backend/backend.ts#L262-L265) `clear()`: `Dexie.delete` isn't awaited; the app restarts right after.
- IPC without request ids: `getTags` ([ipc/main.ts:113](../src/ipc/main.ts#L113)) and `storeFile` ([ipc/renderer.ts:116](../src/ipc/renderer.ts#L116)). Concurrent requests can get each other's replies.
- `onceInitialized` ([ipc/main.ts:58](../src/ipc/main.ts#L58)) fires for any window. If Quick View loads first, the extension's import queue ([main.ts:332-339](../src/main.ts#L332-L339)) goes to a main window that isn't ready, and is then deleted. Tags set in the extension are lost.
- [renderer.tsx:190](../src/renderer.tsx#L190): compares `l.id === f.id` instead of `f.locationId`. Locations reload every time Quick View opens.
- [renderer.tsx:197](../src/renderer.tsx#L197): if the active file isn't in `ids`, `indexOf` gives `-1`, and it reaches `setFirstItem`.
- [Location.ts:286](../src/frontend/entities/Location.ts#L286), [:320](../src/frontend/entities/Location.ts#L320): excluded subfolders are checked with `startsWith` without a path separator. Excluding `/a/b` also hides `/a/b2`.
- [Location.ts:333](../src/frontend/entities/Location.ts#L333) `getDirectoryTree`: no depth limit, follows symlinks. A symlink loop hangs it.

## Security

- All windows have `nodeIntegration: true` and `contextIsolation: false`; the main window also has `nodeIntegrationInSubFrames: true` ([main.ts:93-98](../src/main.ts#L93-L98), [:355-359](../src/main.ts#L355-L359)). Any XSS runs code on the machine. The CSP limits only `script-src` and `worker-src`.
- The clip server ([server.ts:204-258](../src/clipper/server.ts#L204-L258)) is plain HTTP on `localhost:5454`, off by default, turned on in settings.
  - No auth, no Origin check. Any website can send a `text/plain` POST (no CORS preflight) and write a file with any extension into the import folder.
  - No limit on body size.
  - No path traversal: filenames are sanitized.
- Dependencies with advisories: Electron 21 (end of life), `electron-updater` 5 (high), `ag-psd` (high; it parses untrusted PSD files).

## Infrastructure

- **CI** ([test.yml](../.github/workflows/test.yml)): on pushes and PRs to `master`, runs typecheck, lint, tests and the webpack build on Node from `.nvmrc`, without the Electron binary. CodeQL ([codeql-analysis.yml](../.github/workflows/codeql-analysis.yml)) uses `codeql-action` v4.
- **Releases** ([release.yml](../.github/workflows/release.yml)) aren't updated: Node 16, `actions/*` v1, the unmaintained `samuelmeuli/action-electron-builder`. Untested on the fork (roadmap phase 4).
- **Upstream links.**
  - Point to the fork: `repository`, `bugs`, `homepage` in `package.json`; the auto-update source (`build.publish`, `dev-app-update.yml`); bug reports (`githubUrl`); the releases link in the update dialog; the GitHub link in About.
  - Kept on purpose: `appId`, the website, the browser extension (see `CLAUDE.md`).
  - The fork has no releases, so a manual "Check for updates" shows an error. The startup check stays silent.
- **License:** GPL-3.0 (`LICENSE`); `package.json` says `GPL-3.0-only`.
- **Environment:** `engines` (`node >=22`), `packageManager` (`yarn@1.22.22`), `.nvmrc` (24). The Rust toolchain was pinned upstream, to 2022 versions. `masonry` needs nightly gates (`stdsimd`, `atomic_mut_ptr`) that current nightlies lack, so the toolchain can't just be bumped. WASM hasn't been rebuilt in the fork; the output is committed.
- **Extension** is Manifest V2; current Chrome doesn't run those.
- **Duplicate files:** `resources/themes/` and `resources/test_images/` each have both `README.md` and `readme.md` with the same content. Case-insensitive filesystems (Windows, macOS) check out only one of each pair.

## Architecture and tech debt

- **The whole library is in memory.** On startup and on every query, all files become MobX objects, and files with hidden tags are filtered in JS. This limits scale; see [src/backend/README.md](../src/backend/README.md).
- **Logic in the renderer.** Renderer code uses the filesystem, exiftool and the database directly, so turning on `contextIsolation` needs a big refactor.
- **Startup location sync** rescans every folder on the renderer's main thread (a TODO in `LocationStore.watchLocations`).
- **`UiStore`**: 923 lines, 86 actions (dialogs, selection, search, hotkeys, panel sizes, settings). Stores depend on each other in a cycle through `rootStore`.
- **Other debt:** legacy MobX decorators block TS 5; 7 synchronous `sendSync` calls; 96 TODO and 8 FIXME comments; `widgets/MultiSplit/MultiSplitPane.tsx` imports from `src/`.

## Tests

Covered: `Backend` tag operations, `countFiles`, string and date search operators (both `where` and lambda); `TagStore` tag tree operations; `FileStore` save batching and save errors; `encodeFilePath`; binary search in the virtualized renderer; a smoke test for the Jest module mapping (`tests/module-aliases.test.ts`).

Not covered: tag and number search operators, OR searches, the rest of `FileStore`, `LocationStore` (including startup sync), IPC, the clip server, backups, UI.

`LocationStore` and `RootStore` can't be loaded in Jest yet (see "Gotchas" in `CLAUDE.md`). Fix: ESM Jest or an `import.meta` transform.
