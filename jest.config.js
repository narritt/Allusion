module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  // Default imports of CommonJS modules (`import fse from 'fs-extra'`) work in webpack; without
  // esModuleInterop they are `undefined` in tests.
  transform: { '^.+\\.tsx?$': ['ts-jest', { tsconfig: { esModuleInterop: true } }] },
  setupFiles: [
    // FIXME: I did not manage to get Dexie working in an actual Electron test environment. Testing in JavaScript is
    // cursed, so indexeddb is replaced by an in-memory implementation.
    '<rootDir>/tests/setup/indexeddb.js',
    // Crypto module is not stable in the node version we use, nor can we use the browser.
    '<rootDir>/tests/setup/jest.crypto.js',
  ],
  // Mirrors the webpack aliases (webpack.*.js) and asset loaders, so modules that import through
  // `src/`, `common/`, `widgets/`, `resources/` or `wasm/`, or import styles/images, can be loaded in tests.
  // `electron` is replaced by a no-op IPC stub (see tests/setup/electronMock.js).
  // Order matters: asset patterns must come before the alias pattern.
  // Not covered: modules that create workers with `new URL(..., import.meta.url)` (e.g. entities/Location,
  // and therefore RootStore) — ts-jest compiles to CommonJS, where `import.meta` is a type error.
  moduleNameMapper: {
    '^electron$': '<rootDir>/tests/setup/electronMock.js',
    '\\.(css|scss)$': '<rootDir>/tests/setup/styleMock.js',
    '\\.(svg|png|jpg|gif|ico|icns|wasm)$': '<rootDir>/tests/setup/fileMock.js',
    '^(src|common|widgets|resources|wasm)/(.*)$': '<rootDir>/$1/$2',
  },
};
