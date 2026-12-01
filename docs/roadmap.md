# Roadmap

Phases are in priority order. Items inside a phase are mostly independent of each other. The reasons and details for each problem are in [project-status.md](project-status.md); conventions for this file are in [documentation.md](documentation.md).

An item is done when it is merged into `master`, the checks (`yarn typecheck`, `yarn lint:check`, `yarn test`) are green, and `project-status.md` is updated.

## Phase 0. Fork foundation

- [x] Fork `narritt/Allusion`, with remotes `origin` (the fork) and `upstream` (the original; pushing to it is disabled)
- [x] Claude Code documentation: `CLAUDE.md`, `.claude/rules/`, `docs/` (status, roadmap, documentation guide) — #1
- [x] **CI.** `actions/*` v7, Node from `.nvmrc`, `yarn install --frozen-lockfile` without the Electron binary. Steps: typecheck, lint (errors fail), tests, webpack build. CodeQL moved to v4, and the Travis badge in the README replaced with a CI badge
- [x] **Jest.** `moduleNameMapper` for the webpack aliases, styles, images and `electron`, plus a smoke test. Modules that use `import.meta.url` still can't be loaded (see phase 3)
- [x] **Environment.** `engines` (`node >=22`), `packageManager` (`yarn@1.22.22`), `.nvmrc` (24). The Rust toolchain turned out to be pinned upstream already (`rust-toolchain.toml` in each crate)
- [x] **Detach from upstream.**
  - `repository`, `bugs`, `homepage` and `build.publish` in `package.json`, plus `dev-app-update.yml`, now point to the fork;
  - bug reports, the releases link in the update dialog and the GitHub link in About also point to the fork;
  - the website and extension links are kept;
  - `appId` stays the same;
  - the license field in `package.json` is `GPL-3.0-only`
- [x] Fixed the 9 ESLint errors (formatting); 27 warnings remain

## Phase 1. Data correctness

- [ ] Fix the 5 confirmed bugs in `src/backend/backend.ts` (`countFiles`, `mergeTags`, "date equals", the ignoreCase operators, letter case in `equals`). Add regression tests where the problematic condition is not first, and re-enable the `mergeTags` test
- [ ] `FileStore.saveFilesToSave`:
  - take the pending changes before `await`;
  - save pending changes when the window closes;
  - handle save errors
- [ ] Safe restore from backup: make a safety copy before restoring, wait for `Dexie.delete`, roll back if the import fails. Same for `Backend.clear()`
- [ ] IPC:
  - add request ids to main → renderer requests (`getTags`, `storeFile`);
  - `onceInitialized` must wait for the main window specifically, so the extension's import queue is not lost
- [ ] Small bugs:
  - `f.locationId` in the preview window;
  - check excluded subfolders with a path separator;
  - limit the depth of `getDirectoryTree` and don't follow symlinks;
  - `indexOf` returning `-1` in `setFirstItem`

## Phase 2. Security and dependencies

- [ ] Clip server:
  - a secret token known to the extension, and/or an Origin check;
  - a limit on request body size;
  - an allowlist of file extensions;
  - don't return exception text in responses
- [ ] Upgrade Electron step by step (21 → a currently supported version), together with electron-builder and electron-updater. First list the breaking changes in the APIs used in `src/main.ts` and in the workers
- [ ] Update `ag-psd` and the other runtime dependencies with advisories; re-run `yarn audit`
- [ ] Turn off `nodeIntegrationInSubFrames` and tighten the CSP. This is possible without a big refactor

## Phase 3. Architecture and scalability

- [ ] Remove direct access to the filesystem, exiftool and the database from UI code:
  - put these calls behind explicit interfaces;
  - move them into a preload script with `contextBridge`, or into a separate utility process.

  This must be done before `contextIsolation` can be turned on and `nodeIntegration` turned off
- [ ] Stop keeping the whole library in memory: paged or virtual queries, and filter hidden tags inside the query
- [ ] Move startup location sync into a worker, and skip rescanning folders that haven't changed
- [ ] Split `UiStore` (dialogs, selection, search, view settings)
- [ ] Cover `FileStore`, `LocationStore` (startup sync), search and backups with tests. For `LocationStore` and `RootStore`, Jest first has to handle `import.meta.url` (ESM Jest or a transform)

## Phase 4. Ecosystem and releases

- [ ] Move the browser extension to Manifest V3
- [ ] WASM: move from the 2022 toolchains (`nightly-2022-02-24`, Rust 1.59) to a current one, replacing the removed nightly gates `stdsimd` and `atomic_mut_ptr`; build WASM in CI
- [ ] Release pipeline for the fork: rewrite `release.yml` (Node 16, `actions/*` v1 and an unmaintained action right now), code signing, the first fork release (auto-update already points to it)
- [ ] Migrate from legacy MobX decorators to standard decorators and move to TypeScript 5
