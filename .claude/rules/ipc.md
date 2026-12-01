---
paths:
  - "src/ipc/**"
  - "src/main.ts"
  - "src/clipper/**"
---

# IPC and the main process

## Adding a channel

1. Constant and message type in `src/ipc/messages.ts`.
2. A method in `RendererMessenger` (`src/ipc/renderer.ts`) and its pair in `MainMessenger` (`src/ipc/main.ts`).
3. The handler in the "Messaging" block at the end of `src/main.ts`.

## Rules

- **Renderer → main:** only `ipcRenderer.invoke` + `ipcMain.handle`.
- **Main → renderer requests:** `request()` in `src/ipc/main.ts` with `onRequest()` in `src/ipc/renderer.ts`: they send a request id and check it in the reply. The old `send` + `once` pairs (`getTags`, `storeFile`) don't, so concurrent replies can mix. Don't add more of them.
- **No new `sendSync`:** it blocks the renderer.
- **`MainMessenger.onceInitialized()`** fires on `INITIALIZED` from **any** window, main or Quick View.
- **The clip server** (`src/clipper/server.ts`) has no auth and no Origin check: any website can POST to it. Don't widen that (see "Security" in `docs/project-status.md`).
