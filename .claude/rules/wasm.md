---
paths:
  - "wasm/**"
---

# WASM (Rust)

- **Crates.**
  - `wasm/masonry`: gallery layout. It is `no_std` and uses SIMD, atomics and memory shared with the main thread.
  - `wasm/exr-decoder`: EXR decoder.
- **Building.** The `wasm/wasm-build` CLI does the build; `yarn build:masonry` and `yarn build:exr` call it. Details are in `wasm/README.md`.
- **Nightly Rust is required.**
  - `masonry` uses `#![feature(stdsimd)]` and `#![feature(atomic_mut_ptr)]`.
  - The `stdsimd` gate has been removed from recent nightlies, so the build will most likely fail on a current toolchain.
  - There is no `rust-toolchain.toml`; pinning the toolchain is a roadmap item.
- **Two masonry variants** are built: `masonry-scalar` and `masonry-simd` (`+simd128`). The right one is chosen at runtime by `wasm-feature-detect` in `wasm/packages/masonry/index.js`.
- **Build output is committed** to `wasm/packages/`. After changing Rust code, rebuild and commit the output together with the code.
- **SharedArrayBuffer.** The shared `WebAssembly.Memory` needs SharedArrayBuffer, which only works with the COOP/COEP headers (set in `src/main.ts` and `src/index.html`).
- **wasm-bindgen version.** Change it in every crate and in the constant inside `wasm-build` at the same time.
