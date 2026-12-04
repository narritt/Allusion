# Project status

> Snapshot of **2026-12-05**, after roadmap phase 1 and the first part of "Speed". Apart from phases 0 and 1, the code is upstream's last commit `631cfb5` (2023-05-30).
> When you fix a problem, delete it here and tick its item in [roadmap.md](roadmap.md). Conventions: [documentation.md](documentation.md).

## Summary

Mature feature set, strict typing, no lint errors. The hard parts are well optimized: WASM layout, workers, virtualization.

Weak spots:
- upstream stopped in 2023; the fork has just started;
- Electron is long out of support;
- renderer code has full Node access;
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
| `yarn test` | 10 files, 69 tests, all pass (2026-12-05) |
| `yarn typecheck` | 0 errors (with `--skipLibCheck`; without it, 27 errors in lib declarations from `dom` + `webworker`) |
| `yarn lint:check` | 0 errors, 27 warnings (15 `no-unnecessary-condition`, 11 `no-non-null-assertion`, 1 `exhaustive-deps`) |
| `yarn production` | builds; one expected warning: `fsevents` missing (optional, macOS only) |
| `yarn audit` | runtime: 14 advisories (Electron, electron-updater, ag-psd, others); with dev dependencies: 564 (23 critical, 341 high) |

## Known bugs

Found by reading code, not reproduced, unless noted.

- **A new image can take over another image's entry and tags.** Moves are recognized by `ino`, but [folderWatcher.worker.ts:110](../src/frontend/workers/folderWatcher.worker.ts#L110) gets it as a JS number, and Windows file ids above 2^53 are rounded. In a real library of 33,535 files, 40 different files share an `ino` with another one. [LocationStore.addFile](../src/frontend/stores/LocationStore.ts#L472) then treats the new file as the old one, moved.
- [RootStore.ts:109](../src/frontend/stores/RootStore.ts#L109): tag counts are computed once, from the files shown when the first load ends. They are wrong until restart if a search was restored or the user opened a folder before that.
- [FileStore.ts:331](../src/frontend/stores/FileStore.ts#L331): `fetchAllFiles` and `fetchUntaggedFiles` clear the search first, which starts another `fetchAllFiles`. Its result is dropped, but the whole table is read twice.
- [Tag.ts:50-57](../src/frontend/entities/Tag.ts#L50-L57): tags save through a `reaction` with a 500 ms delay, and `TagStore.save` doesn't await or catch `backend.saveTag`. Tag edits in the last 500 ms before closing are lost; a failed save is an unhandled rejection. Files don't have this problem any more (`FileStore.flushSaves`).
- [backup-scheduler.ts:151-152](../src/backend/backup-scheduler.ts#L151-L152): after a failed restore is rolled back, the main window reopens the database, but Quick View's connection stays closed until restart.
- Symlinked subfolders: `getDirectoryTree` ([fs.ts](../common/fs.ts)) skips them, so they can't be excluded as sub-locations, but the folder watcher (chokidar, follows symlinks by default) still imports their files.

## Security

- All windows have `nodeIntegration: true` and `contextIsolation: false`; the main window also has `nodeIntegrationInSubFrames: true` ([main.ts:93-98](../src/main.ts#L93-L98), [:380-384](../src/main.ts#L380-L384)). Any XSS runs code on the machine. The CSP limits only `script-src` and `worker-src`.
- The clip server ([server.ts](../src/clipper/server.ts)) is plain HTTP on `localhost:5454`, off by default, turned on in settings. It rejects web-page Origins and foreign Hosts (DNS rebinding), saves only image extensions, limits bodies to 100 MB and sanitizes filenames.
  - No token yet: any local program can still use it. Planned with the fork's own MV3 extension (roadmap phase 4).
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
- **Startup location sync** rescans every folder on the renderer's main thread (a TODO in `LocationStore.watchLocations`). chokidar opens one watcher per image: in a library of 33.5k files that is 34.8k handles, and the scan takes 5.5 s. Reading the folders without it takes 0.5 s.
- **Showing the whole library** creates every `ClientFile` again: 1.4 s of blocked UI for 33.5k files, 0.24 s when they are reused.
- **`UiStore`**: 923 lines, 86 actions (dialogs, selection, search, hotkeys, panel sizes, settings). Stores depend on each other in a cycle through `rootStore`.
- **Other debt:** legacy MobX decorators block TS 5; 7 synchronous `sendSync` calls; 96 TODO and 8 FIXME comments; `widgets/MultiSplit/MultiSplitPane.tsx` imports from `src/`.

## Tests

Covered: `Backend` tag operations, `countFiles`, string and date search operators (both `where` and lambda); `TagStore` tag tree operations; `FileStore` save batching and save errors, dropping of old queries, existence checks; thumbnail updates; backup restore and its rollback; main → renderer request ids and `onceInitialized`; clip server request checks; `encodeFilePath`, `getDirectoryTree`; binary search in the virtualized renderer; a smoke test for the Jest module mapping (`tests/module-aliases.test.ts`).

Not covered: tag and number search operators, OR searches, the rest of `FileStore`, `LocationStore` (including startup sync), the rest of IPC, auto-backup scheduling, UI.

`LocationStore` and `RootStore` can't be loaded in Jest yet (see "Gotchas" in `CLAUDE.md`). Fix: ESM Jest or an `import.meta` transform.
