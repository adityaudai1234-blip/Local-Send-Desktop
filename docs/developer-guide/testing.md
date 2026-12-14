# Testing & Contributing

BeamDrop's CI workflow (`.github/workflows/ci.yml`) enforces strict frontend typechecking, React UI tests, Rust formatting, Rust unit/integration tests, Clippy lints, and native package validation on every push and pull request.

## Frontend Verification Commands

Run from the repository root:

```bash
# TypeScript static type checking
npm run lint

# Phase 8 UI helper assertions
npx tsx --test tests/phase8_ui_helpers.test.ts

# Vitest & React Testing Library suite
npm test

# Production Vite bundle
npm run build
```

## Rust Backend Verification Commands

Run from `src-tauri/`:

```bash
# Enforce rustfmt formatting
cargo fmt --all -- --check

# Compile check across library, binary, and integration tests
cargo check --all-targets

# Run all unit & integration tests (including tests/phase9_integration.rs)
cargo test --all-targets

# Strict Clippy gate with zero warnings allowed
cargo clippy --all-targets --all-features -- -D warnings
```

## Linux DEB Packaging Validation (CI Parity)

On Ubuntu, CI also verifies the generated `.deb` package before marking a build green:

- `dpkg-deb --info` & `dpkg-deb --contents` metadata (`Package: beam-drop`, `Architecture: amd64`, exact runtime `Depends` without duplicates, `/usr/bin/beamdrop` permissions).
- `desktop-file-validate` on `/usr/share/applications/BeamDrop.desktop`.
- Presence of `32x32`, `64x64`, `128x128`, and `512x512` `beamdrop.png` icons under `/usr/share/icons/hicolor/`.
- Actual `sudo apt-get install -y` check followed by `command -v beamdrop` and `ldd /usr/bin/beamdrop` shared library resolution.

## Contributing Guidelines

1. **Fork & Branch**: Create feature or bugfix branches off `main`.
2. **Keep Logic Grounded**: Follow BeamDrop's security boundary—cryptographic key handling, path validation, and file I/O belong strictly in Rust.
3. **Run All Gates Locally**: Ensure `npm run lint`, `npm test`, `cargo fmt --all -- --check`, `cargo test --all-targets`, and `cargo clippy --all-targets --all-features -- -D warnings` pass before opening a pull request.
4. **Never Suppress Warnings Without Justification**: Fix Clippy lints directly rather than adding broad `#[allow(...)]` attributes.
5. **Open Pull Requests & Issues**: Submit changes against [`adityaudai1234-blip/Local-Send-Desktop`](https://github.com/adityaudai1234-blip/Local-Send-Desktop).
