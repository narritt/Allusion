[![CI](https://github.com/narritt/Allusion/actions/workflows/test.yml/badge.svg?branch=master)](https://github.com/narritt/Allusion/actions/workflows/test.yml)

<img alt="Allusion" src="./resources/images/helpcenter/logo-about-helpcenter-dark.jpg" width="250" />

Allusion is a tool for artists to organize their **visual library**: one place for all their references, inspiration and other images.

[Read more about Allusion →](https://allusion-app.github.io/)

> **About this fork.** A maintained fork of [allusion-app/Allusion](https://github.com/allusion-app/Allusion), which has been inactive since May 2023. State and plans: [docs/project-status.md](docs/project-status.md), [docs/roadmap.md](docs/roadmap.md).

## Installation

The fork has no releases yet. The last official builds are on the [upstream Releases page](https://github.com/allusion-app/Allusion/releases).

## Development

You need [Node.js](https://nodejs.org/en/download/) 22+ (CI uses the version in `.nvmrc`) and Yarn 1. Without Yarn, run `npx yarn@1.22.22 <command>` instead of `yarn <command>`.

1. `yarn install`: installs dependencies and the Electron binary.
2. `yarn dev`: builds into `build/` and rebuilds on changes. Keep it running.
3. `yarn start` in a second terminal. After a change, reload the window with Ctrl/Cmd + R.

Before a pull request, run the CI checks: `yarn typecheck`, `yarn lint:check`, `yarn test`.

### Release build

`yarn package` builds an installer for your platform into `dist/` with [electron-builder](https://www.electron.build/) (configured in `package.json`).

## More

User docs and FAQ: the upstream [wiki](https://github.com/allusion-app/Allusion/wiki). Contributor notes (architecture, commands, pitfalls): [CLAUDE.md](CLAUDE.md).
