# Project status

> Snapshot as of **2026-12-01**. The code matches the last upstream commit `631cfb5` (2023-05-30).
> This file is maintained together with the code: when you fix a problem, remove it from here and tick the matching item in [roadmap.md](roadmap.md). Conventions: [documentation.md](documentation.md).

## Summary

The feature set is mature and well thought out. Typing is strict and lint is almost clean. The hardest parts are well optimized: WASM layout, workers, virtualization.

Weak spots:
- the project has been frozen since 2023;
- Electron has long been out of support;
- renderer code has full Node access;
- search and data handling have confirmed bugs;
- tests cover a small part of the code;
- CI most likely does not work.

Overall rating: about **5/10**.

## Features

- **Locations**: watched folders (chokidar). Moves and renames are detected without losing tags; subfolders can be excluded.
- **Tags**: hierarchical, with colors and hiding. Tags can be merged and moved by drag-and-drop, and read from or written to file metadata through exiftool (`HierarchicalSubject`, `Subject`, `Keywords`).
- **Search**: advanced (AND/OR over strings, numbers, dates and tags), with saved searches.
- **Viewing**: Grid, Masonry (vertical and horizontal), List, a slide mode with zoom, and a separate Quick View window.
- **Formats**: web formats, TIFF, PSD, EXR, KRA (via the embedded thumbnail), ICO.
- **Clip server** with a browser extension; images clipped while the app is closed are imported on next start.
- **Maintenance**: auto-backups (6 rotating + daily + weekly), database export and import, auto-update, themes, remappable hotkeys.

## Stack

| Component | Version | Status |
|---|---|---|
| App | 1.0.0-rc.10 | — |
| Electron | 21.3.0 | out of support since 2023 (Chromium 106) |
| electron-builder / electron-updater | 23.6 / 5.3 | outdated; the updater has a high-severity advisory |
| TypeScript | 4.9 | legacy MobX decorators |
| React / MobX | 18.2 / 6.8 | current major versions |
| Dexie | 3.2 | — |
| webpack / Jest | 5 / 29 | — |
| Rust → WASM | nightly, wasm-bindgen 0.2.80 | toolchain not pinned |
| Node in CI | 16 | out of support |

Size: about 25k lines of TS/TSX (10.2k `.ts` and 14.6k `.tsx`) and about 1.5k lines of Rust.

## Check results (2026-12-01, Node 24)

| Check | Result |
|---|---|
| `yarn test` | 4 files, 25 tests, all pass |
| `tsc --noEmit --skipLibCheck` | 0 errors (without the flag: 27 errors in library declarations caused by `dom` + `webworker`) |
| ESLint | 9 errors (8 prettier, 1 quotes, all formatting) and 27 warnings (15 `no-unnecessary-condition`, 11 `no-non-null-assertion`, 1 `exhaustive-deps`) |
| `yarn audit` | runtime dependencies: 14 advisories (Electron, electron-updater, ag-psd, others); including dev dependencies: 564 (23 critical, 341 high) |

## Known bugs

### Confirmed by tests

Each bug was reproduced with a separate probe test. Those tests are not in the repository yet; add them together with the fix.

| # | Where | Problem | Impact |
|---|---|---|---|
| 1 | [backend.ts:240](../src/backend/backend.ts#L240) `countFiles` | `where('tags').between(...).count()` on the multiEntry index counts index entries, not files | The "Untagged" counter is too low or negative. If it is exactly 0, tagging an untagged file throws in `decrementNumUntaggedFiles`. Used when the app starts with a remembered search |
| 2 | [backend.ts:207-210](../src/backend/backend.ts#L207-L210) `mergeTags` | `retainArray` runs on a copy (`slice`), and the condition `tag !== A \|\| tag !== B` is always true | After merging tags, the file keeps a duplicate tag. The `mergeTags` test is commented out ([tests/backend.test.ts:123](../tests/backend.test.ts#L123)) |
| 3 | [backend.ts:545](../src/backend/backend.ts#L545) `filterDateLambda` | `equals` uses `\|\|` instead of `&&` | A "date equals" condition that is not first in an AND search matches every file |
| 4 | [backend.ts:438](../src/backend/backend.ts#L438) `filterStringLambda` | No branches for `equalsIgnoreCase` and `startsWithIgnoreCase` | These operators (available in the UI) return nothing when they are not the first condition |
| 5 | [backend.ts:418-459](../src/backend/backend.ts#L418-L459) | `where.equals` is case-sensitive, the `equals` lambda is not | Search results depend on the order of conditions |

### Found by reading the code, not reproduced

- [FileStore.ts:494-497](../src/frontend/stores/FileStore.ts#L494-L497): `filesToSave.clear()` runs after `await`.
  - File changes that arrive while a save is in progress are lost.
  - Pending saves are not flushed when the window closes: the `beforeunload` handler ([renderer.tsx:161](../src/renderer.tsx#L161)) only closes exiftool.
  - `debounce` returns `undefined` instead of a Promise, so a failed save becomes an unhandled rejection.
- [backup-scheduler.ts:113-125](../src/backend/backup-scheduler.ts#L113-L125): restoring deletes the database without `await` and without a safety copy. A corrupt backup file leaves the library empty.
- [backend.ts:277-280](../src/backend/backend.ts#L277-L280) `clear()`: `Dexie.delete` is not awaited, and the app restarts right after it.
- IPC without request ids: `getTags` ([ipc/main.ts:113](../src/ipc/main.ts#L113)) and `storeFile` ([ipc/renderer.ts:116](../src/ipc/renderer.ts#L116)). Concurrent requests can receive each other's replies.
- `onceInitialized` ([ipc/main.ts:58](../src/ipc/main.ts#L58)) fires for any window. If Quick View finishes loading first, the extension's import queue ([main.ts:332-339](../src/main.ts#L332-L339)) is sent to a main window that isn't ready, and then the queue is deleted. Tags assigned in the extension are lost.
- [renderer.tsx:190](../src/renderer.tsx#L190): compares `l.id === f.id` instead of `f.locationId`. Locations are reloaded every time Quick View opens.
- [renderer.tsx:197](../src/renderer.tsx#L197): if the active file is not among `ids`, `indexOf` returns `-1` and that value reaches `setFirstItem`.
- [Location.ts:286](../src/frontend/entities/Location.ts#L286), [:320](../src/frontend/entities/Location.ts#L320): excluded subfolders are checked with `startsWith` without a path separator. Excluding `/a/b` also hides `/a/b2`.
- [Location.ts:333](../src/frontend/entities/Location.ts#L333) `getDirectoryTree`: unlimited depth and follows symlinks. A symlink loop makes it hang.

## Security

- Every window has `nodeIntegration: true` and `contextIsolation: false`; the main window also has `nodeIntegrationInSubFrames: true` ([main.ts:93-98](../src/main.ts#L93-L98), [:355-359](../src/main.ts#L355-L359)). Any XSS means code execution on the machine. The CSP only restricts `script-src` and `worker-src`.
- The clip server ([server.ts:204-258](../src/clipper/server.ts#L204-L258)) is plain HTTP on `localhost:5454`. It is off by default and turned on in settings.
  - No authentication and no Origin check. Any open website can send a `text/plain` POST (such requests skip the CORS preflight) and write a file with any extension into the import folder.
  - The request body size is unlimited.
  - Path traversal is not possible: filename sanitization prevents it.
- Dependencies with known advisories: Electron 21 (end of life), `electron-updater` 5 (high), `ag-psd` (high; it parses untrusted PSD files).

## Infrastructure

- **CI** ([.github/workflows](../.github/workflows/)): `actions/checkout@v1`, `setup-node@v1`, `cache@v2`, Node 16, the deprecated `set-output`, CodeQL v1. Most likely broken; it has not been run on the fork. Lint is not part of CI.
- **Releases** are built by `samuelmeuli/action-electron-builder` on `v*` tags; that action is unmaintained.
- **Links to upstream:**
  - `repository` in `package.json`: electron-builder derives the auto-update source from it, so a fork build would update from upstream releases;
  - `githubUrl` in `common/config.ts`: bug reports go to `allusion-app/VisualLibrary`;
  - `dev-app-update.yml`;
  - extension store links.
- **License:** `LICENSE` is GPL-3.0, but `package.json` says `"ISC"`.
- **README:** the build badge points to Travis, which no longer works.
- **Environment:** no `engines` field or `.nvmrc`; no `rust-toolchain.toml`.
- **WASM:** needs nightly Rust with the removed `stdsimd` gate, so rebuilding on a current toolchain is most likely broken. The built output is committed.
- **Extension** is Manifest V2: current Chrome no longer runs such extensions.

## Architecture and tech debt

- **The whole library lives in memory.** On startup and on every query, all files become MobX objects, and files with hidden tags are filtered out in JS. This caps how far the app can scale; see [src/backend/README.md](../src/backend/README.md).
- **Logic in the renderer.** Renderer code works with the filesystem, exiftool and the database directly, so `contextIsolation` can't be turned on without a large refactor.
- **Location sync on startup** is a full rescan of every folder on the renderer's main thread (a TODO in `LocationStore.watchLocations`).
- **`UiStore`** has 923 lines and 86 actions: dialogs, selection, search, hotkeys, panel sizes, settings. Stores depend on each other in a cycle through `rootStore`.
- **Other debt:**
  - legacy MobX decorators block the move to TS 5;
  - 7 synchronous `sendSync` calls;
  - 96 TODO and 8 FIXME comments;
  - `widgets/MultiSplit/MultiSplitPane.tsx` imports from `src/`.

## Tests

Covered:
- `Backend`: tag operations;
- `TagStore`: tag tree operations;
- `encodeFilePath`;
- binary search in the virtualized renderer.

Not covered: search, `FileStore`, `LocationStore` (including startup sync), IPC, the clip server, backups, UI.

Blocker: Jest doesn't understand import aliases (`jest.config.js` has no `moduleNameMapper`), so most stores can't be loaded in tests.
