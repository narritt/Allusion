---
paths:
  - "src/ipc/**"
  - "src/main.ts"
  - "src/clipper/**"
---

# IPC and the main process

## Adding a channel

1. Add the constant and the message type to `src/ipc/messages.ts`.
2. Add a method to `RendererMessenger` (`src/ipc/renderer.ts`) and its counterpart to `MainMessenger` (`src/ipc/main.ts`).
3. Register the handler in the "Messaging" block at the end of `src/main.ts`.

## Rules

- **Renderer → main requests:** use only `ipcRenderer.invoke` + `ipcMain.handle`.
- **Main → renderer requests:** pass a request id and check it in the reply. The existing `send` + `once` pairs (`getTags`, `storeFile`) don't do this, so concurrent requests can receive each other's replies. Don't add new pairs like that.
- **`sendSync`** blocks the renderer; don't add new calls.
- **`MainMessenger.onceInitialized()`** fires on `INITIALIZED` from **any** window, both the main window and Quick View. Keep that in mind if you are waiting for the main window specifically.
- **Database data.** The main process can't see IndexedDB. It can only get database data by asking the main window's renderer.
- **The clip server** (`src/clipper/server.ts`) accepts requests without authentication and without an Origin check, so any website can send it a POST. Changes must not widen this attack surface (see "Security" in `docs/project-status.md`).
