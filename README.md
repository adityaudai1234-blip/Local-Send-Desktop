# BeamDrop

**BeamDrop** (`com.beamdrop.app`) is a cross-platform peer-to-peer local network file and folder sharing desktop application built with **Tauri 2**, **Rust**, **React 19**, and **TypeScript**. It transfers files directly over local Wi-Fi or Ethernet between Desktop (Windows, Linux, macOS) and compatible Android clients without cloud storage or external upload relays.

---

## Core Features

- **Zero-Cloud Local Transfers**: Direct device-to-device transfers over local Wi-Fi / LAN using TCP & WebSocket channels (`53317`) and UDP multicast mDNS discovery (`5353`).
- **End-to-End Encryption & Identity Pinning**: Ed25519 identity keys stored via OS keyring, ephemeral X25519 ECDH + HKDF-SHA256 key derivation, ChaCha20-Poly1305 / AES-256-GCM AEAD framing, replay guards, and strict peer public-key pinning.
- **QR Code & 6-Digit Pairing**: Interactive QR pairing generator and webcam/manual QR scanner with 6-digit visual verification codes.
- **Large File & Folder Streaming**: Constant-memory streaming for multi-GB files, recursive folder hierarchy preservation (including empty directories), adaptive chunk sizing (`64 KB – 4 MB`), SHA-256 verification, atomic `.part` writes, and transfer crash recovery.
- **Desktop Integration**: System tray status & quick actions, categorize-able OS notifications, Light/Dark/System themes, UI scaling, keyboard shortcuts (`Ctrl/Cmd+O`, `Ctrl/Cmd+Shift+O`, `Ctrl/Cmd+K`, `Ctrl/Cmd+Q`), and first-launch setup wizard.
- **Diagnostics & Signed Updates**: Redacted structured rotating logs, exportable sanitized diagnostic bundles, release channels (`Stable`, `Beta`, `Development`), versioned release notes, and Ed25519 signature verification client infrastructure.

---

## Supported Platforms

| Operating System | Architecture | Distribution Formats |
| --- | --- | --- |
| **Windows 10 / 11** | `x86_64` | NSIS Installer (`.exe`), Windows Installer (`.msi`) |
| **Linux** | `x86_64` | `.AppImage`, `.deb`, `.rpm` |
| **macOS 12+** | Apple Silicon (`arm64`) & Intel (`x86_64`) | `.dmg`, `.app` bundle |

> **Note**: Pre-built binaries are produced by the `.github/workflows/release.yml` CI pipeline or by building locally with Tauri CLI.

---

## Quick Start

### Installation
Follow the step-by-step setup and firewall guide in [`docs/INSTALLATION_GUIDE.md`](docs/INSTALLATION_GUIDE.md).

### Basic Usage
1. Launch **BeamDrop** and complete (or skip) the first-launch onboarding wizard to set your broadcast name and download folder.
2. Ensure both devices are on the same Wi-Fi/LAN subnet (with local port `53317` allowed through local firewalls).
3. Select files or drag-and-drop folders into **Dashboard**, pick a nearby or trusted device, and send — or pair a new device in **Trusted Devices** via QR code.

See [`docs/USER_GUIDE.md`](docs/USER_GUIDE.md) for complete workflows.

---

## Security Highlights

- **No Cloud Relays**: File payloads never leave your local network.
- **Strict Path Confinement**: Untrusted filenames, Windows device names, traversal segments, and symlink escapes are rejected before writing inside your configured download folder.
- **SQLite Resilience**: WAL mode, parameterized queries, atomic session persistence, pre-migration backups, and automatic corrupt database quarantine.
- **Log Redaction & CSP**: Structured logs automatically redact private keys, PEM blocks, and tokens; strict Tauri v2 CSP restricts script execution.

Full cryptographic and protocol specifications are documented in [`SECURITY_ARCHITECTURE.md`](SECURITY_ARCHITECTURE.md) and [`walkthrough.md`](walkthrough.md).

---

## Development Setup

### Prerequisites
- Node.js `22+` and `npm`
- Rust toolchain (`rustc`, `cargo`, `clippy`) + Tauri 2 system prerequisites

### Commands

```bash
# Install frontend dependencies
npm ci

# Run frontend TypeScript check, Vitest suite, and production build
npm run lint
npm test
npm run build

# Synchronize version across version.json, package.json, Cargo.toml, tauri.conf.json
npm run version:sync

# Run Rust unit and integration tests
cd src-tauri && cargo test --all-targets

# Launch native desktop development build (requires Rust + Tauri system libs)
npx tauri dev

# Build distributable native bundle
npx tauri build
```

For full architecture, signing keys, and release instructions, see [`docs/DEVELOPER_GUIDE.md`](docs/DEVELOPER_GUIDE.md).

---

## Troubleshooting

- **Peers not appearing**: Confirm both devices are on the same subnet (not Guest Wi-Fi with AP isolation) and UDP port `5353` + TCP port `53317` are permitted. Use **Add Device** to connect directly by LAN IP.
- **Linux Tray Icon missing on GNOME**: Install `libayatana-appindicator3-1` and GNOME AppIndicator shell extension.
- **macOS unsigned Gatekeeper prompt**: If installing an unsigned local build, right-click **BeamDrop.app** -> **Open** once.

---

## License

Released under the [MIT License](LICENSE).
