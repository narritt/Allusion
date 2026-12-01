[![CI](https://github.com/narritt/Allusion/actions/workflows/test.yml/badge.svg?branch=master)](https://github.com/narritt/Allusion/actions/workflows/test.yml)

<img alt="Allusion" src="./resources/images/helpcenter/logo-about-helpcenter-dark.jpg" width="250" />

Allusion is a tool built for artists, aimed to help you organize your **Visual Library** – A single place that contains your entire collection of references, inspiration and any other kinds of images.

[Read more about Allusion →](https://allusion-app.github.io/)

> **About this fork.** This is a maintained fork of [allusion-app/Allusion](https://github.com/allusion-app/Allusion), which has been inactive since May 2023. Current state and plans: [docs/project-status.md](docs/project-status.md) and [docs/roadmap.md](docs/roadmap.md).

## Installation

This fork has no releases yet. The last official builds of Allusion are on the [upstream Releases page](https://github.com/allusion-app/Allusion/releases).

## Development

### Quick Start

You need [Node.js](https://nodejs.org/en/download/) 22 or newer (CI uses the version in `.nvmrc`) and Yarn 1. If Yarn isn't installed, run the commands below as `npx yarn@1.22.22 <command>` instead of `yarn <command>`.

1. Run `yarn install` to install or update all dependencies (this also downloads the Electron binary).
2. Run `yarn dev` to build the project files to the `/build` directory. It keeps running and rebuilds files when they change.
3. In a second terminal, run `yarn start` to start the application. Refresh the window (Ctrl/Cmd + R) after modifying a file to load the updated build files.

Before opening a pull request, run the same checks as CI: `yarn typecheck`, `yarn lint:check` and `yarn test`.

### Release Build

An installable executable can be built using `yarn package` for your platform in the `/dist` folder. The building is performed using the [electron-builder](https://www.electron.build/) package, and is configured by a section in the `package.json` file.

## Further Information

User documentation and frequently asked questions are in the upstream [wiki](https://github.com/allusion-app/Allusion/wiki). Notes for contributors (architecture, commands, pitfalls) are in [CLAUDE.md](CLAUDE.md).
