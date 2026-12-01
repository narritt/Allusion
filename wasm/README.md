# WebAssembly

WASM is used where JavaScript lacks **steady** performance. In long or CPU-heavy tasks, garbage collection slows JS down over time, and implicit number casts get in the way of byte-level control. Rust gives fast code that still reads as high-level, and makes it easy to build WASM modules and reuse Rust libraries.

## Setup

Install Rust with `cargo` and `rustup` ([guide](https://www.rust-lang.org/tools/install)).

## wasm-build

A small CLI that builds a crate and packages the output, for cases `wasm-pack` can't handle. `yarn build:masonry` and `yarn build:exr` call it; see them in `package.json` for examples. To run it by hand:

```
cd wasm/wasm-build
cargo run CRATE_NAME [PACKAGE_NAME] [-- RUSTC_FLAGS]
```

- `CRATE_NAME`: the crate's folder in `wasm/`.
- `PACKAGE_NAME` (optional): output folder in `wasm/packages/`; defaults to `CRATE_NAME`.
- `RUSTC_FLAGS` (optional): flags passed to rustc.

Much of it is hard-coded; change the code if you need more. The output goes to `wasm/packages/` and is committed.

## Caveats

- **WASM can't detect features at runtime.** Build one version per feature set and pick one in JS.
- **wasm-bindgen:** update it in every crate and in the version constant in `wasm-build`.
- **wasm-opt** binaries are committed by hand. To update, copy them for each platform from [binaryen releases](https://github.com/WebAssembly/binaryen/releases).
