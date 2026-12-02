---
paths:
  - "src/ipc/**"
  - "src/main.ts"
  - "src/clipper/**"
  - "tests/ipc.test.ts"
---

# IPC and the main process

## Adding a channel

1. Constant and message type in `src/ipc/messages.ts`.
2. A method in `RendererMessenger` (`src/ipc/renderer.ts`) and its pair in `MainMessenger` (`src/ipc/main.ts`).
3. The handler in the "Messaging" block at the end of `src/main.ts`.

## Rules

- **Renderer → main:** only `ipcRenderer.invoke` + `ipcMain.handle`.
- **Main → renderer requests:** `request()` in `src/ipc/main.ts` with `onRequest()` in `src/ipc/renderer.ts`: they send a request id and check it in the reply, so concurrent replies don't mix. No bare `send` + `once` pairs.
- **No new `sendSync`:** it blocks the renderer.
- **`MainMessenger.onceInitialized(wc)`** waits for `INITIALIZED` from that window only: both the main window and Quick View send it.
- **Tests:** `tests/ipc.test.ts` replaces `electron` with a real `EventEmitter` via `jest.mock`.
- **The clip server** (`src/clipper/server.ts`) accepts only extension Origins (or none), a localhost Host and image extensions; there's no token yet. New endpoints go through `handleRequest` and its checks; tests: `tests/clip-server.test.ts`.
