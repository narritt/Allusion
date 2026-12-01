---
paths:
  - "wasm/**"
---

# WASM (Rust)

- **Crates.**
  - `wasm/masonry`: gallery layout. It is `no_std` and uses SIMD, atomics and memory shared with the main thread.
  - `wasm/exr-decoder`: EXR decoder.
- **Building.** The `wasm/wasm-build` CLI does the build; `yarn build:masonry` and `yarn build:exr` call it. Details are in `wasm/README.md`.
- **The toolchain is pinned per crate** in `rust-toolchain.toml`: `masonry` uses `nightly-2022-02-24`, `exr-decoder` uses `stable-2022-02-24` (Rust 1.59). `wasm-build` reads that file and installs the toolchain through rustup itself.
  - Don't bump it casually. `masonry` needs `#![feature(stdsimd)]` and `#![feature(atomic_mut_ptr)]`, and current nightlies no longer have those gates. Upstream also notes that toolchains from 1.60 on gave rust-lld errors and slower SIMD code (commit `02fc8738`).
  - Moving to a current toolchain is a roadmap item (phase 4).
- **Two masonry variants** are built: `masonry-scalar` and `masonry-simd` (`+simd128`). The right one is chosen at runtime by `wasm-feature-detect` in `wasm/packages/masonry/index.js`.
- **Build output is committed** to `wasm/packages/`. After changing Rust code, rebuild and commit the output together with the code.
- **SharedArrayBuffer.** The shared `WebAssembly.Memory` needs SharedArrayBuffer, which only works with the COOP/COEP headers (set in `src/main.ts` and `src/index.html`).
- **wasm-bindgen version.** Change it in every crate and in the constant inside `wasm-build` at the same time.
