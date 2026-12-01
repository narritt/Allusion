# Masonry layout

Build: `yarn build:masonry`.

Needs Chrome 91+: it uses modules in web workers, shared memory and SIMD.

The wasm-opt bundled with wasm-pack doesn't handle SIMD, so the build calls the wasm-bindgen CLI directly. Cargo reads `.cargo/config.toml` and `rust-toolchain.toml`, downloads the toolchain and rebuilds the standard library with atomics.
