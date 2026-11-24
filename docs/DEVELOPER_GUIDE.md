# BeamDrop Developer & Release Engineering Guide

This document describes BeamDrop's architecture, local build pipeline, testing strategy, semantic version synchronization, code signing setup, update server manifest specification, and automated GitHub Actions release workflow.

---

## 1. Architecture Overview

BeamDrop (`com.beamdrop.app`) consists of two cleanly decoupled layers connected over Tauri 2 IPC:

1. **Frontend (`src/`)**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Zustand stores.
   - `src/services/tauriBridge.ts`: Typed bridge dispatching `invoke()` calls in Tauri desktop runtime and isolated preview fallbacks only when `!isTauriEnvironment()`.
   - `src/stores/`: Modular reactive state (`appStore`, `deviceStore`, `pairingStore`, `connectionStore`, `transferStore`, `securityStore`, `performanceStore`, `settingsStore`).
   - `src/data/releaseInfo.ts`: Synchronized release version, dependency credits, MIT license text, and versioned release notes.
2. **Rust Native Backend (`src-tauri/src/`)**:
   - `discovery/`: mDNS peer discovery & presence announcements (`mdns-sd`).
   - `pairing/`: QR/PIN ephemeral pairing sessions and verification handshake.
   - `security/` & `trusted_devices/` & `privacy/` & `audit/`: Ed25519 identity management, OS keyring storage, X25519 + HKDF-SHA256 session derivation, ChaCha20-Poly1305 / AES-256-GCM AEAD encryption, replay protection, and SQLite audit logging.
   - `networking/`: Connection lifecycle, heartbeats, reconnects, and authenticated messaging.
   - `transfers/` & `folders/` & `file_system/` & `filesystem_security/`: Streaming chunk sender/receiver, path confinement, symlink escape rejection, `.part` atomic commit, SHA-256 verification, and recursive folder streaming.
   - `adaptive_chunking/`, `io_optimizer/`, `network_optimizer/`, `throughput_monitor/`, `transfer_scheduler/`: Throughput monitoring and concurrency management.
   - `history/`: WAL-mode SQLite persistence, corruption backup recovery, and `create_migration_backup` pre-migration backup snapshots.
   - `system_tray/`, `notifications/`, `preferences/`, `diagnostics/`, `updater/`: OS tray/notifications, persistent preferences, secret-redacted rotating logs, release channels, and Ed25519 update manifest verification.

Protocol specifications live in the root `*_SPEC.md` and `SECURITY_ARCHITECTURE.md` documents.

---

## 2. Synchronized Version Management

All version numbers are managed from a single source of truth: `/version.json`.

```bash
# Synchronize existing version.json across package.json, Cargo.toml, tauri.conf.json, releaseInfo.ts
npm run version:sync

# Bump version and build number together
node scripts/sync-version.mjs --version 1.1.0 --build 101
```

Files kept synchronized:
- `/version.json`
- `/package.json`
- `/src-tauri/Cargo.toml`
- `/src-tauri/tauri.conf.json`
- `/src/data/releaseInfo.ts`
- `src-tauri/src/services/mod.rs` reads `env!("CARGO_PKG_VERSION")` directly at compile time.

---

## 3. Application Icons

Regenerate all PNG (`32x32` through `512x512`), `tray-icon.png`, Windows multi-resolution `icon.ico`, and macOS `icon.icns` deterministically using:

```bash
python3 scripts/generate-icons.py
```

---

## 4. Building & Optimizing Production Bundles

### Frontend Optimization (`vite.config.ts`)
- `esbuild` minification, CSS splitting, disabled production sourcemaps (`sourcemap: false`), and manual vendor chunking (`react-vendor`, `ui-icons`, `qr-tools`).

### Rust Release Optimization (`src-tauri/Cargo.toml`)
- `[profile.release]` enables `opt-level = 3`, `lto = "thin"`, `codegen-units = 1`, `panic = "abort"`, and `strip = "symbols"`.

### Native Tauri Packaging Commands

```bash
# Build native bundles for the current host OS (Windows NSIS/MSI, Linux DEB/RPM/AppImage, macOS DMG/App)
npx tauri build
```

---

## 5. Code Signing Configuration

**Never commit certificates, private keys, or signing passwords into the repository.** All signing credentials are supplied strictly via environment variables / GitHub Actions secrets.

### Windows (Authenticode)
- Set CI secrets / env vars for Tauri signing (`WINDOWS_CERTIFICATE`, `WINDOWS_CERTIFICATE_PASSWORD`) or set `"certificateThumbprint"` dynamically in CI when an EV/OV code-signing certificate is provisioned.
- Uses SHA-256 digest and timestamp server `http://timestamp.digicert.com`.
- Without credentials, Windows builds succeed cleanly as unsigned `.exe`/`.msi` installers.

### macOS (Apple Developer & Notarization)
- Hardened Runtime (`"hardenedRuntime": true`) and minimal entitlements (`src-tauri/macos/Entitlements.plist`) + privacy strings (`src-tauri/macos/Info.plist`).
- Required CI secrets for signed + notarized DMGs:
  - `APPLE_CERTIFICATE` (base64 `.p12`)
  - `APPLE_CERTIFICATE_PASSWORD`
  - `APPLE_SIGNING_IDENTITY`
  - `APPLE_ID`, `APPLE_PASSWORD` (app-specific password), `APPLE_TEAM_ID`
- Without Apple credentials, CI produces unsigned `.app` and `.dmg` bundles.

### Linux Integrity Verification
- CI generates `SHA256SUMS-<target>.txt` alongside `.AppImage`, `.deb`, and `.rpm` packages.

---

## 6. Auto-Update Server Configuration (`latest.json`)

BeamDrop ships with client-side updater configuration, channel management (`stable`, `beta`, `development`), HTTPS validation, semver downgrade blocking, and Ed25519 signature verification (`src-tauri/src/updater/mod.rs`).

No public update server is hardcoded or assumed. To host your own update feed:

1. Generate a signing keypair (store private key ONLY in CI secrets):
   ```bash
   npx tauri signer generate -w ~/.tauri/beamdrop.key
   ```
2. Configure `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` in GitHub Actions secrets.
3. Host a `latest.json` manifest over HTTPS:
   ```json
   {
     "version": "1.0.1",
     "notes": "Security fixes and transfer stability improvements.",
     "pubDate": "2026-12-01T12:00:00Z",
     "channel": "stable",
     "platforms": {
       "windows-x86_64": {
         "url": "https://releases.beamdrop.app/v1.0.1/BeamDrop_1.0.1_x64-setup.exe",
         "signature": "<base64-ed25519-signature>"
       },
       "linux-x86_64": {
         "url": "https://releases.beamdrop.app/v1.0.1/BeamDrop_1.0.1_amd64.AppImage",
         "signature": "<base64-ed25519-signature>"
       },
       "darwin-aarch64": {
         "url": "https://releases.beamdrop.app/v1.0.1/BeamDrop_1.0.1_aarch64.dmg",
         "signature": "<base64-ed25519-signature>"
       }
     }
   }
   ```
4. Configure the HTTPS endpoint at build time (`BEAMDROP_UPDATE_ENDPOINT`) or inside **Settings -> About -> Software Updates**.

---

## 7. Testing & Release Process

```bash
# Frontend Verification
npm run lint
npx tsx --test tests/phase8_ui_helpers.test.ts
npm test
npm run build
bun audit

# Backend Verification (requires Rust toolchain)
cd src-tauri
cargo test --all-targets
cargo clippy --all-targets -- -D warnings
```

Tagging a release (`git tag v1.0.0 && git push origin v1.0.0`) automatically triggers `.github/workflows/release.yml`, runs the full verification gate, packages installers for Windows, Linux, and macOS, generates checksums, and creates a draft GitHub Release.
