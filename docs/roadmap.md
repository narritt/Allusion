# Roadmap

Phases in priority order; items within a phase are mostly independent. Details on each problem: [project-status.md](project-status.md). Conventions: [documentation.md](documentation.md).

An item is done when it is merged into `master`, `yarn typecheck`, `yarn lint:check` and `yarn test` are green, and `project-status.md` is updated.

## Phase 0. Fork foundation: done ([#1](https://github.com/narritt/Allusion/pull/1), [#2](https://github.com/narritt/Allusion/pull/2))

## Phase 1. Data correctness: done ([#4](https://github.com/narritt/Allusion/pull/4), [#5](https://github.com/narritt/Allusion/pull/5))

## Speed: large libraries and slow disks

- [x] Show existing thumbnails without waiting for the original; check once per session whether a file exists; drop results of old queries; start the folder scan after the first images
- [ ] Thumbnail queue: visible images first, drop requests from the previous folder
- [ ] Create missing thumbnails in the background
- [ ] Exact file ids (`ino`) for recognizing moved files, with a migration. Do it before or together with the next item
- [ ] One recursive watcher per location instead of one per image (Windows, macOS). Needs tests for moved files: a missed move loses tags
- [ ] Reuse `ClientFile` objects between queries

## Phase 2. Security and dependencies

- [x] Clip server: Origin and Host checks; body size limit; file extension allowlist; no exception text in responses. The token moved to the MV3 item: the published extension can't send one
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

- [ ] Browser extension to Manifest V3, with a secret token for the clip server (it still trusts requests without an Origin)
- [ ] WASM: move from the 2022 toolchains (`nightly-2022-02-24`, Rust 1.59) to current ones, replacing the removed nightly gates `stdsimd` and `atomic_mut_ptr`; build WASM in CI
- [ ] Fork release pipeline: rewrite `release.yml` (now Node 16, `actions/*` v1, an unmaintained action), code signing, first fork release (auto-update already points to it)
- [ ] Move from legacy MobX decorators to standard ones, and to TypeScript 5
