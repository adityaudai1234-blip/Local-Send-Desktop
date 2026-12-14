# Introduction

**BeamDrop** (`com.beamdrop.app`) is a cross-platform desktop application for **fast, private, local peer-to-peer file and folder sharing** over Wi-Fi or Ethernet. Built with **Tauri 2**, **Rust**, **Tokio**, **React 19**, **TypeScript**, and **SQLite**, it moves files directly between devices on the same local area network without uploading data to cloud servers or external relays.

<div class="bd-diagram-frame" style="margin: 1.5rem 0;">
  <img src="/diagrams/beamdrop-live-banner.svg" alt="BeamDrop live peer-to-peer encrypted LAN transfer" />
</div>

## What is BeamDrop?

BeamDrop is a desktop LocalSend alternative designed around explicit cryptographic identity verification and resilient streaming transfers. Instead of relying on browser intermediaries or unauthenticated LAN drops, BeamDrop pairs devices via ephemeral QR codes, pins each peer's **Ed25519** public key, establishes forward-secret **X25519 + HKDF-SHA256** encrypted channels, and streams files directly over **TCP port `53317`**.

## Why BeamDrop?

- **No Cloud Dependency**: Your files never leave your local subnet. Transfers happen at full Wi-Fi or Gigabit Ethernet speeds directly between peers.
- **Zero File Size Caps**: Streaming disk I/O with pooled chunk buffers (`ChunkBufferPool`) and adaptive chunk windows (`64 KB – 4 MB`) lets you send multi-gigabyte files without loading entire files into RAM.
- **Folder Structure Preservation**: Send deeply nested directories—including empty folders—with automatic path sanitization and collision renaming.
- **Verifiable Trust**: mDNS discovery grants **zero trust** by itself. Pairing binds both devices' Ed25519 keys with a 6-digit visual Short Authentication String (SAS).
- **Resilient Persistence**: Transfers, trusted peers, privacy preferences, and security audit logs persist locally in WAL-mode SQLite databases with automatic corruption recovery.

## How BeamDrop Works

1. **Discover (`UDP 5353`)**: `MdnsDiscoveryManager` advertises `_beamdrop._tcp.local.` on your subnet and listens for nearby devices (with a `90s` TTL and manual IP/port fallback).
2. **Pair (`QR + 6-Digit SAS`)**: One device displays an ephemeral 300-second QR session payload (`beamdrop-pairing` `v1.0`); the peer scans it via webcam (`jsQR`) or pastes the payload, and both users verify the matching 6-digit visual code before pinning the Ed25519 key.
3. **Authenticate & Encrypt (`TCP 53317`)**: Peers negotiate ephemeral X25519 keys and derive four domain-separated directional keys (`BDC1`, `BDC2`, `BDF1`, `BDF2`) using HKDF-SHA256 for ChaCha20-Poly1305 / AES-256-GCM AEAD encryption.
4. **Stream & Verify (`.part` → Final File)**: File chunks stream directly inside the confined destination directory into temporary `<name>.<transfer_id>.part` files while computing an incremental **SHA-256** hash. Only upon exact byte-count and SHA-256 confirmation is the `.part` file atomically renamed to its final destination.

## Supported Platforms

| Target | Status in Repository | Distribution Format | Notes |
| :--- | :--- | :--- | :--- |
| **Ubuntu / Debian Linux (`amd64`)** | Built & validated in CI | `BeamDrop_1.0.0_amd64.deb` | Debian package `beam-drop`, executable `/usr/bin/beamdrop` |
| **Windows 10 / 11 (`x64`)** | Built & validated in CI | `BeamDrop_1.0.0_x64-setup.exe` | NSIS installer with per-user install & uninstaller hooks |
| **macOS** | Desktop source config present | *Not distributed* | `tauri.conf.json` contains macOS config, but CI builds `.deb` and `.exe` only |
| **Android** | Wire protocol compatible (`v1.0`) | *Companion protocol spec* | Desktop protocol specs (`PAIRING_SPEC.md`, `TRANSFER_PROTOCOL_SPEC.md`) target Android parity |

## Project Status

- **Current Version**: `1.0.0` (Build `#100`, Wire Protocol `1.0`, License `MIT`)
- **CI Packaging**: Automated GitHub Actions builds produce and verify Linux `.deb` and Windows `.exe` installers on push, pull request, and release tags.
- **Updates**: Client-side updater UI (`Settings -> About -> Software Updates`) supports `Stable`, `Beta`, and `Development` channels with HTTPS-only manifest checks and Ed25519 verification, though **no public update server is hosted or configured by default**.
- **Security Audit**: Security controls are covered by Rust unit and integration tests (`cargo test --all-targets`), and no external third-party security audit has been performed.
