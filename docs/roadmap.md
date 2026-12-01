# Roadmap

Phases in priority order; items within a phase are mostly independent. Details on each problem: [project-status.md](project-status.md). Conventions: [documentation.md](documentation.md).

An item is done when it is merged into `master`, `yarn typecheck`, `yarn lint:check` and `yarn test` are green, and `project-status.md` is updated.

## Phase 0. Fork foundation: done ([#1](https://github.com/narritt/Allusion/pull/1), [#2](https://github.com/narritt/Allusion/pull/2))

## Phase 1. Data correctness

- [x] Fix the 5 confirmed bugs in `src/backend/backend.ts`: `countFiles`, `mergeTags`, "date equals", the ignoreCase operators, letter case in `equals`. Add regression tests with the bad condition not first; re-enable the `mergeTags` test
- [x] `FileStore.saveFilesToSave`: take pending changes before `await`, save them when the window closes, handle save errors
- [x] Safe backup restore: make a safety copy first, await `Dexie.delete`, roll back if the import fails. Same for `Backend.clear()`
- [x] IPC: request ids for main → renderer requests (`getTags`, `storeFile`); `onceInitialized` must wait for the main window, so the extension's import queue isn't lost
- [ ] Small bugs: `f.locationId` in the preview window; path separator when checking excluded subfolders; depth limit and no symlinks in `getDirectoryTree`; `indexOf` returning `-1` in `setFirstItem`

## Phase 2. Security and dependencies

- [ ] Clip server: a secret token known to the extension and/or an Origin check; body size limit; file extension allowlist; no exception text in responses
- [ ] Upgrade Electron step by step from 21 to a supported version, with electron-builder and electron-updater. First list the breaking changes in APIs used by `src/main.ts` and the workers
- [ ] Update `ag-psd` and other runtime dependencies with advisories; re-run `yarn audit`
- [ ] Turn off `nodeIntegrationInSubFrames` and tighten the CSP (no big refactor needed)

## Phase 3. Architecture and scalability

- [ ] Move filesystem, exiftool and database access out of UI code: first behind explicit interfaces, then into a `contextBridge` preload or a utility process. Required before `contextIsolation` can go on and `nodeIntegration` off
- [ ] Stop keeping the whole library in memory: paged or virtual queries, hidden-tag filtering inside the query
- [ ] Run startup location sync in a worker; skip unchanged folders
- [ ] Split `UiStore` (dialogs, selection, search, view settings)
- [ ] Tests for `FileStore`, `LocationStore` (startup sync), search and backups. `LocationStore` and `RootStore` first need Jest to handle `import.meta.url` (ESM Jest or a transform)

## Phase 4. Ecosystem and releases

- [ ] Browser extension to Manifest V3
- [ ] WASM: move from the 2022 toolchains (`nightly-2022-02-24`, Rust 1.59) to current ones, replacing the removed nightly gates `stdsimd` and `atomic_mut_ptr`; build WASM in CI
- [ ] Fork release pipeline: rewrite `release.yml` (now Node 16, `actions/*` v1, an unmaintained action), code signing, first fork release (auto-update already points to it)
- [ ] Move from legacy MobX decorators to standard ones, and to TypeScript 5
