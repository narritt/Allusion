---
paths:
  - "wasm/**"
---

# WASM (Rust)

- **Crates:** `wasm/masonry` (gallery layout; `no_std`, SIMD, atomics, memory shared with the main thread) and `wasm/exr-decoder` (EXR).
- **Build:** `yarn build:masonry` and `yarn build:exr` run the `wasm/wasm-build` CLI (see `wasm/README.md`).
- **The toolchain is pinned per crate** in `rust-toolchain.toml`: `masonry` on `nightly-2022-02-24`, `exr-decoder` on `stable-2022-02-24` (Rust 1.59). `wasm-build` installs it via rustup.
  - Don't bump it casually. `masonry` needs `#![feature(stdsimd)]` and `#![feature(atomic_mut_ptr)]`, which current nightlies don't have. Upstream also saw rust-lld errors and slower SIMD from 1.60 on (commit `02fc8738`).
  - The upgrade is roadmap phase 4.
- **Two masonry builds:** `masonry-scalar` and `masonry-simd` (`+simd128`). `wasm-feature-detect` in `wasm/packages/masonry/index.js` picks one at runtime.
- **After changing Rust code,** rebuild and commit `wasm/packages/` with the code.
- **wasm-bindgen version:** change it in every crate and in the constant in `wasm-build` at once.
