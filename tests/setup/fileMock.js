// Stand-in for asset imports (images, SVGs, .wasm) in Jest. Webpack turns these into a URL string,
// and SVGs imported from .tsx files additionally into a React component (see custom.d.ts).
module.exports = {
  __esModule: true,
  default: 'test-file-stub',
  ReactComponent: () => null,
};
