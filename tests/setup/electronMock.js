// Stand-in for the `electron` module in Jest. The real package throws on require when its binary
// was not downloaded (e.g. CI installs with ELECTRON_SKIP_BINARY_DOWNLOAD=1), and IPC can't work
// outside Electron anyway. Tests that need IPC behaviour should mock these methods explicitly.
const noop = () => {};

module.exports = {
  ipcRenderer: {
    send: noop,
    sendSync: noop,
    invoke: () => Promise.resolve(undefined),
    on: noop,
    once: noop,
    removeListener: noop,
  },
};
