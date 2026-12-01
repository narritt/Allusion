// dexie-export-import (backups) reads Blobs with the browser's FileReader and reads `self` when it loads.
// Import this before it.
const g = globalThis as any;
g.self ??= globalThis;
g.FileReader ??= class FileReader {
  result: unknown;
  error: unknown;
  onload?: (ev: { target: FileReader }) => void;
  onerror?: (ev: { target: FileReader }) => void;

  readAsText(blob: Blob) {
    this.read(blob.text());
  }

  readAsArrayBuffer(blob: Blob) {
    this.read(blob.arrayBuffer());
  }

  private read(promise: Promise<unknown>) {
    promise.then(
      (result) => {
        this.result = result;
        this.onload?.({ target: this });
      },
      (error) => {
        this.error = error;
        this.onerror?.({ target: this });
      },
    );
  }
};

export {};
