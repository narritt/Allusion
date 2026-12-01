# Roadmap

Phases are in priority order. Items inside a phase are mostly independent of each other. The reasons and details for each problem are in [project-status.md](project-status.md); conventions for this file are in [documentation.md](documentation.md).

An item is done when it is merged into `master`, the checks (tsc, eslint, jest) are green, and `project-status.md` is updated.

## Phase 0. Fork foundation

- [x] Fork `narritt/Allusion`, with remotes `origin` (the fork) and `upstream` (the original)
- [x] Claude Code documentation: `CLAUDE.md`, `.claude/rules/`, `docs/` (status, roadmap, documentation guide)
- [ ] **CI.** Move to current `actions/*` versions and a Node LTS, with `yarn install --frozen-lockfile`. Steps: `tsc --noEmit --skipLibCheck`, eslint without `--fix`, `jest`. Remove or update CodeQL v1, and drop the Travis badge from the README
- [ ] **Jest.** Add `moduleNameMapper` to `jest.config.js` for the `src/`, `common/`, `widgets/`, `resources/`, `wasm/` aliases, so stores can be tested
- [ ] **Environment.** Add `engines` to `package.json` and an `.nvmrc`; pin the Rust version in `rust-toolchain.toml`
- [ ] **Detach from upstream.**
  - `repository` and `publish` in `package.json` (the auto-update source), `githubUrl`, `dev-app-update.yml`;
  - decide what to do about the extension store links;
  - set the license in `package.json` to GPL-3.0
- [ ] Fix the 9 ESLint errors (formatting)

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
- [ ] Cover `FileStore`, `LocationStore` (startup sync), search and backups with tests

## Phase 4. Ecosystem and releases

- [ ] Move the browser extension to Manifest V3
- [ ] WASM: switch to current feature gates or stable APIs, pin the toolchain, build WASM in CI
- [ ] Release pipeline for the fork: a current electron-builder setup in GitHub Actions, code signing, auto-update from the fork's releases
- [ ] Migrate from legacy MobX decorators to standard decorators and move to TypeScript 5
