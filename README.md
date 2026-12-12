<div align="center">

<img src="public/beamdrop-icon.svg" alt="BeamDrop Logo" width="112" height="112" />

# BeamDrop

**Cross-Platform, End-to-End Encrypted Local Network File & Folder Sharing**

[![Version](https://img.shields.io/badge/Version-1.0.0-6366F1?style=for-the-badge&logo=semver&logoColor=white)](version.json)
[![Build](https://img.shields.io/badge/Build-%23100-4F46E5?style=for-the-badge)](version.json)
[![License](https://img.shields.io/badge/License-MIT-10B981?style=for-the-badge&logo=open-source-initiative&logoColor=white)](LICENSE)
[![Tauri 2](https://img.shields.io/badge/Tauri-2.0-24C8D8?style=for-the-badge&logo=tauri&logoColor=white)](src-tauri/tauri.conf.json)
[![Rust](https://img.shields.io/badge/Rust-2021-DEA584?style=for-the-badge&logo=rust&logoColor=111827)](src-tauri/Cargo.toml)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=111827)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](tsconfig.json)

[![Platforms](https://img.shields.io/badge/Platforms-Windows%20(.exe)%20%7C%20Ubuntu%2FDebian%20(.deb)%20%7C%20Android--Compat-0F172A?style=flat-square&logo=linux&logoColor=white)](#-supported-platforms)
[![DEB Package](https://img.shields.io/badge/Linux-.deb%20(amd64)-E95420?style=flat-square&logo=ubuntu&logoColor=white)](#-how-to-create-a-deb-package-debian--ubuntu)
[![Windows Installer](https://img.shields.io/badge/Windows-NSIS%20.exe%20(x64)-0078D4?style=flat-square&logo=windows&logoColor=white)](#-how-to-download--install)
[![Encryption](https://img.shields.io/badge/Crypto-Ed25519%20%2B%20X25519%20%2B%20ChaCha20--Poly1305-059669?style=flat-square&logo=letsencrypt&logoColor=white)](#-security--privacy-architecture)
[![Zero Cloud](https://img.shields.io/badge/Cloud%20Relay-Zero%20%2F%20LAN%20Only-1E293B?style=flat-square&logo=wifi&logoColor=white)](#-core-features)
[![CI Workflow](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?style=flat-square&logo=github-actions&logoColor=white)](.github/workflows/ci.yml)

[How It Works](#-how-beamdrop-works-live-pipeline) •
[Architecture](#%EF%B8%8F-system--runtime-architecture) •
[Download & Install](#-how-to-download--install) •
[Create `.deb` Package](#-how-to-create-a-deb-package-debian--ubuntu) •
[Core Features](#-core-features) •
[Security](#-security--privacy-architecture) •
[Development](#-development--testing) •
[Troubleshooting](#-troubleshooting)

<br /><br />

<img src="docs/assets/beamdrop-live-banner.svg" alt="BeamDrop Live Peer-to-Peer Encrypted LAN File Transfer Animation" width="100%" />

</div>

---

## 🌟 Overview

**BeamDrop** (`com.beamdrop.app`) is a high-speed, zero-cloud, peer-to-peer local network file and folder sharing desktop application built with **Tauri 2**, **Rust**, **React 19**, and **TypeScript**.

Send single files, multi-gigabyte archives, or deeply nested folder trees directly over Wi-Fi or Ethernet between **Windows**, **Linux**, **macOS**, and compatible **Android** devices — with real cryptographic identity pinning, end-to-end encrypted transport, streaming disk I/O, crash recovery, and native OS integration.

> 🔒 **Local Network Only** — BeamDrop never uploads files to cloud servers, Firebase, or third-party relays. All discovery, pairing, and encrypted streaming happen directly on your LAN.

---

## ✨ Core Features

| Category | Sticker | Capabilities |
| :--- | :---: | :--- |
| **LAN Discovery** | 📡 | Automatic peer discovery via UDP multicast mDNS (`5353`, `_beamdrop._tcp` & `_localsend._tcp`) plus manual IP/port connection fallback. |
| **QR & PIN Pairing** | 📱 | Ephemeral QR code pairing generator, webcam/manual QR scanner (`jsQR`), and 6-digit visual verification codes for Android & Desktop. |
| **E2E Encryption** | 🔐 | Ed25519 long-term identity keys in OS keyring, ephemeral X25519 ECDH + HKDF-SHA256 session keys, ChaCha20-Poly1305 / AES-256-GCM AEAD, and anti-replay counters. |
| **Folder & Multi-File** | 📁 | Recursive directory transfers preserving exact nested hierarchy and empty folders, with pre-flight total size & file count calculation. |
| **High-Speed Engine** | ⚡ | Zero-load streaming I/O, adaptive chunk sizing (`64 KB – 4 MB`), SHA-256 verification, atomic `.part` file writes, and resumable crash recovery. |
| **Queue & History** | 📊 | Priority-aware transfer scheduler, pause/resume/cancel/retry, persistent WAL-mode SQLite history, filtering, statistics, and CSV/JSON export. |
| **Desktop Polish** | 🖥️ | System tray quick menu, native OS notifications, Light/Dark/System themes, UI scaling, keyboard shortcuts (`Ctrl/Cmd+O/Shift+O/K/Q`), and onboarding wizard. |
| **Signed Updates** | 🚀 | Release channels (`Stable`, `Beta`, `Development`), HTTPS-only manifest checks, semver downgrade blocking, Ed25519 verification, and sanitized diagnostic export. |

---

## ⚡ How BeamDrop Works (Live Pipeline)

<div align="center">
  <img src="docs/assets/beamdrop-how-it-works-live.svg" alt="How BeamDrop Works — Live End-to-End 4-Stage Pipeline and Wire Sequence" width="100%" />
</div>

BeamDrop moves files from peer discovery to verified disk storage in **four deterministic stages** without touching any cloud infrastructure:

### 1. Local LAN Discovery (`UDP 5353`)
- On launch, `MdnsDiscoveryManager` broadcasts and browses `_beamdrop._tcp.local.` (plus `_localsend._tcp.local.` compatibility) over LAN multicast.
- Discovered devices emit `discovery:device-discovered` events to the UI with device name, platform, local IP, and listening port (`53317`).
- **Zero Implicit Trust**: mDNS advertisements only establish presence — stale peers expire after a `90s` TTL, and users can also pair manually by IP/port (`Add Device`) when multicast is restricted.

### 2. Ephemeral QR Pairing & Identity Pinning
- Displaying a pairing QR code generates a single-use `UUIDv4` session ID and a **300-second (5-minute)** ephemeral payload (`beamdrop-pairing` `v1.0`) containing the device's **Ed25519** public key and SHA-256 fingerprint — never the private key.
- Scanning the QR via webcam (`jsQR`) or pasting the payload lets both sides independently compute an identical **6-digit visual Short Authentication String (SAS)** (`SHA-256(sessionId + clientPub + serverPub) mod 1,000,000`).
- Once confirmed by the user, the peer's public key is pinned in local SQLite (`IdentityPinOutcome::TrustedMatch`), blocking future impersonation or silent key swaps.

### 3. Forward-Secret Encrypted Session (`TCP 53317`)
- Active peer sessions run an authenticated handshake with fresh ephemeral **X25519 ECDH** keys and **HKDF-SHA256** key derivation producing directional session keys (`BDC1`/`BDC2` for control frames, `BDF1`/`BDF2` for file chunks).
- Every packet is encrypted with **ChaCha20-Poly1305** / **AES-256-GCM** AEAD using strictly monotonic 12-byte sequence nonces and a ±120s timestamp/UUID anti-replay window.
- `ConnectionManager` maintains persistent connections via periodic heartbeat ping/pong probes and exponential backoff reconnects.

### 4. Streaming Chunk Transfer & Atomic Verification
- **Protocol Sequence**: `TRANSFER_REQUEST` → `TRANSFER_ACCEPTED` (or `TRANSFER_REJECTED`) → `TRANSFER_STARTED` → per-file `FILE_METADATA` → binary-framed `FILE_CHUNK` packets → `FILE_VERIFICATION` → `TRANSFER_PROGRESS` / `TRANSFER_COMPLETED`.
- **Adaptive Chunking**: Chunks scale dynamically (`64 KB – 4 MB`) using pooled buffers and `ConcurrencyCoordinator` semaphores so large folders stream with low memory overhead.
- **Crash-Safe Atomic Writes**: Incoming bytes write strictly inside the confined destination directory into `<sanitized_name>.<transfer_id>.part`, updating a streaming **SHA-256** digest on the fly. Only after `FILE_VERIFICATION` matches is the `.part` file atomically promoted to its final path (with collision-safe `(1)`, `(2)` renaming); mismatches or cancellations delete `.part` files immediately.

---

## 🏗️ System & Runtime Architecture

<div align="center">
  <img src="docs/assets/beamdrop-architecture-live.svg" alt="BeamDrop Tauri 2, Tokio Async Runtime, Native Rust Core, and React 19 Architecture" width="100%" />
</div>

| Layer | Key Modules | Responsibilities |
| :--- | :--- | :--- |
| **Frontend UI** | `src/pages/*`, `src/stores/*`, `src/services/tauriBridge.ts` | React 19 + TypeScript + Tailwind v4 UI, Zustand state hydration, live transfer speed graphs, QR generator/scanner, and typed Tauri IPC commands/events. |
| **Tauri 2 + Tokio Runtime** | `src-tauri/src/lib.rs`, `networking/connection_manager.rs`, `discovery/mdns.rs`, `transfers/manager.rs` | `AppState::new()` builds managers synchronously on the main thread; `.setup()` spawns async workers via `tauri::async_runtime::spawn` inside Tauri's Tokio `1.x` runtime; `watch` channels & tracked `JoinHandle`s enforce clean shutdown on exit. |
| **Security & Crypto Core** | `src-tauri/src/crypto/*`, `security/*` | OS Keyring Ed25519 identity persistence (`keyring`), X25519 + HKDF-SHA256 session engine, `zeroize` key clearing on drop, redacting diagnostic logger, and strict CSP. |
| **Filesystem & SQLite** | `src-tauri/src/folders/*`, `transfers/*`, `history/*` | Path-traversal / Windows reserved-name / symlink-escape rejection, recursive directory manifest builder, and 3 WAL-mode SQLite databases (`beamdrop_data.sqlite`, `beamdrop_transfers.sqlite`, `beamdrop_security.sqlite`) with pre-migration backups. |

---

## 💻 Supported Platforms

| Platform | Sticker | Architecture | Package Formats |
| :--- | :---: | :--- | :--- |
| **Debian / Ubuntu / Mint / Pop!_OS** | 🐧 | `amd64` (`x86_64`) | `.deb` (`BeamDrop_1.0.0_amd64.deb`) |
| **Windows 10 / 11** | 🪟 | `x64` (`x86_64`) | NSIS Setup `.exe` (`BeamDrop_1.0.0_x64-setup.exe`) |
| **Android (Compatible Peer)** | 🤖 | LAN Protocol `v1.0` | Pairs & transfers directly with Desktop |

---

## 📥 How to Download & Install

### Option 1: Download Pre-Built Installers (GitHub Releases / CI)

1. Go to the repository's **Releases** page (or **Actions → BeamDrop CI / BeamDrop Release & Packaging** workflow artifacts).
2. Download the installer matching your OS along with its `SHA256SUMS-*.txt` checksum file:
   - **Debian / Ubuntu**: `BeamDrop_1.0.0_amd64.deb`
   - **Windows**: `BeamDrop_1.0.0_x64-setup.exe`
3. **Verify SHA-256 Checksum** before installing:
   ```bash
   # Linux
   sha256sum -c SHA256SUMS-linux-amd64.txt
   ```
   ```powershell
   # Windows PowerShell
   Get-FileHash .\BeamDrop_1.0.0_x64-setup.exe -Algorithm SHA256
   ```

### Option 2: Download Source Code

```bash
git clone https://github.com/adityaudai1234-blip/Local-Send-Desktop.git
cd Local-Send-Desktop
```

> Or download the `.zip` / `.tar.gz` source archive from the repository page and extract it, then open a terminal inside the extracted folder.

### Quick Install & Launch Commands (After Downloading)

- **Ubuntu / Debian (`.deb`)**:
  ```bash
  sudo apt update
  sudo apt install ./BeamDrop_1.0.0_amd64.deb

  # Launch from terminal (never run as root) or Ubuntu application launcher:
  beamdrop

  # Verify installed binary & package contents (Debian package name is beam-drop):
  command -v beamdrop
  dpkg -L beam-drop

  # Uninstall cleanly anytime:
  sudo apt remove beam-drop
  ```
- **Windows**: Run `BeamDrop_1.0.0_x64-setup.exe`, select shortcuts (Start Menu / Desktop), and allow **Private network** access in Windows Defender Firewall when prompted.

---

## 📦 How to Create a `.deb` Package (Debian / Ubuntu)

You can generate a production `.deb` installer using **Method 1 (Official Tauri 2 Bundler — Recommended)**, **Method 2 (Manual `dpkg-deb` Packaging)**, or **Method 3 (Automated GitHub Actions CI)**.

---

### Method 1: Build `.deb` via Tauri 2 Bundler (Recommended)

#### Step 1 — Install Ubuntu / Debian System Dependencies

Run the following on Ubuntu `22.04+`, Debian `12+`, Pop!_OS, or Linux Mint:

```bash
sudo apt-get update
sudo apt-get install -y \
  build-essential \
  curl \
  wget \
  file \
  patchelf \
  dpkg-dev \
  fakeroot \
  libssl-dev \
  libxdo-dev \
  libwebkit2gtk-4.1-dev \
  libgtk-3-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev
```

> **Note**: `src-tauri/tauri.conf.json` specifies runtime `.deb` dependencies: `libwebkit2gtk-4.1-0`, `libgtk-3-0`, `libayatana-appindicator3-1`, `librsvg2-2`, and `xdg-utils`.

#### Step 2 — Install Node.js (22+) & Rust Toolchain

```bash
# Install Rust via rustup (if not already installed)
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
source "$HOME/.cargo/env"

# Verify Node.js >= 22 and Cargo are available
node -v
npm -v
rustc --version
cargo --version
```

> If you need Node.js 22 on Ubuntu/Debian, install via [nvm](https://github.com/nvm-sh/nvm) or NodeSource (`curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs`).

#### Step 3 — Install Frontend Dependencies & Sync Version

```bash
npm ci
npm run version:sync
```

*(Optional)* Verify frontend types, tests, and icons before packaging:

```bash
npm run lint
npm test
python3 scripts/generate-icons.py   # Only needed if icon artwork changed
```

#### Step 4 — Build ONLY the `.deb` Installer

Since `@tauri-apps/cli` is not bundled inside `package.json`, invoke Tauri CLI v2 directly with `npx` (or install `cargo install tauri-cli --version "^2.0"`):

```bash
# Compiles the optimized Vite frontend (dist/), compiles release Rust binary,
# and packages the .deb archive cleanly
npx @tauri-apps/cli@^2.2.0 build --bundles deb
```

#### Step 5 — Locate the Generated `.deb` File

Tauri places the finished Debian package here:

```text
src-tauri/target/release/bundle/deb/BeamDrop_1.0.0_amd64.deb
```

List it to confirm the exact filename:

```bash
ls -lh src-tauri/target/release/bundle/deb/*.deb
```

#### Step 6 — Inspect, Verify & Install Your `.deb` File

```bash
# 1. Inspect Debian control metadata (Package, Version, Depends, Section, Maintainer)
dpkg-deb --info src-tauri/target/release/bundle/deb/*.deb

# 2. List all files the .deb installs into the system (/usr/bin, .desktop, icons)
dpkg-deb --contents src-tauri/target/release/bundle/deb/*.deb

# 3. Generate SHA-256 checksum for distribution
sha256sum src-tauri/target/release/bundle/deb/*.deb > SHA256SUMS-deb.txt

# 4. Install cleanly via apt (automatically pulls missing runtime libraries)
sudo apt install ./src-tauri/target/release/bundle/deb/*.deb

# 5. Verify executable & installed files
command -v beamdrop
dpkg -L beam-drop
```

Launch **BeamDrop** from your Ubuntu application launcher or terminal (`beamdrop`), and uninstall cleanly anytime with:

```bash
sudo apt remove beam-drop
```

---

### Method 2: Build a `.deb` Manually with `dpkg-deb`

If you compiled the release frontend and Rust binary separately (or want full control over custom Debian package layout and `src-tauri/linux/beamdrop.desktop`), you can assemble the `.deb` directly:

#### 1. Compile Frontend + Release Binary

```bash
npm ci
npm run build
cargo build --manifest-path src-tauri/Cargo.toml --release
```

This creates the stripped, LTO-optimized binary at `src-tauri/target/release/beamdrop`.

#### 2. Assemble the Debian Staging Tree

```bash
VERSION="1.0.0"
ARCH="$(dpkg --print-architecture)"   # e.g., amd64 or arm64
PKG_DIR="dist-deb/beamdrop_${VERSION}_${ARCH}"

rm -rf dist-deb
mkdir -p \
  "${PKG_DIR}/DEBIAN" \
  "${PKG_DIR}/usr/bin" \
  "${PKG_DIR}/usr/share/applications" \
  "${PKG_DIR}/usr/share/icons/hicolor/32x32/apps" \
  "${PKG_DIR}/usr/share/icons/hicolor/64x64/apps" \
  "${PKG_DIR}/usr/share/icons/hicolor/128x128/apps" \
  "${PKG_DIR}/usr/share/icons/hicolor/256x256/apps" \
  "${PKG_DIR}/usr/share/icons/hicolor/512x512/apps"

# Copy binary and desktop entry
install -m 0755 src-tauri/target/release/beamdrop "${PKG_DIR}/usr/bin/beamdrop"
install -m 0644 src-tauri/linux/beamdrop.desktop "${PKG_DIR}/usr/share/applications/beamdrop.desktop"

# Copy application icons
install -m 0644 src-tauri/icons/32x32.png "${PKG_DIR}/usr/share/icons/hicolor/32x32/apps/beamdrop.png"
install -m 0644 src-tauri/icons/64x64.png "${PKG_DIR}/usr/share/icons/hicolor/64x64/apps/beamdrop.png"
install -m 0644 src-tauri/icons/128x128.png "${PKG_DIR}/usr/share/icons/hicolor/128x128/apps/beamdrop.png"
install -m 0644 src-tauri/icons/256x256.png "${PKG_DIR}/usr/share/icons/hicolor/256x256/apps/beamdrop.png"
install -m 0644 src-tauri/icons/512x512.png "${PKG_DIR}/usr/share/icons/hicolor/512x512/apps/beamdrop.png"
```

#### 3. Create `DEBIAN/control`

```bash
INSTALLED_KB=$(du -sk "${PKG_DIR}/usr" | cut -f1)

cat <<EOF > "${PKG_DIR}/DEBIAN/control"
Package: beam-drop
Version: ${VERSION}
Section: net
Priority: optional
Architecture: ${ARCH}
Installed-Size: ${INSTALLED_KB}
Depends: libwebkit2gtk-4.1-0, libgtk-3-0, libayatana-appindicator3-1, librsvg2-2, xdg-utils
Maintainer: BeamDrop Contributors <support@beamdrop.app>
Homepage: https://beamdrop.app
Description: Direct encrypted local-network file and folder sharing
 BeamDrop is a cross-platform peer-to-peer local device discovery and
 end-to-end encrypted file sharing desktop client built with Tauri 2,
 Rust, and React.
EOF
```

#### 4. Package with `dpkg-deb`

```bash
dpkg-deb --build --root-owner-group "${PKG_DIR}"
ls -lh "dist-deb/beamdrop_${VERSION}_${ARCH}.deb"
```

Install & test your manually created `.deb`:

```bash
sudo apt install "./dist-deb/beamdrop_${VERSION}_${ARCH}.deb"
```

---

### Method 3: Automated `.deb` & `.exe` Build via GitHub Actions

This repository includes [`.github/workflows/ci.yml`](.github/workflows/ci.yml) and [`.github/workflows/release.yml`](.github/workflows/release.yml), which build only the two primary desktop distribution installers:

- **Ubuntu Linux (`ubuntu-latest`)**: `BeamDrop_1.0.0_amd64.deb` (with `dpkg-deb` and install verification)
- **Windows (`windows-latest`)**: `BeamDrop_1.0.0_x64-setup.exe` (NSIS)

- **Via Git Tag**:
  ```bash
  git tag v1.0.0
  git push origin v1.0.0
  ```
- **Via Manual Trigger**: Open **GitHub → Actions → BeamDrop CI / BeamDrop Release & Packaging → Run workflow**.

---

## 🔥 Firewall & Network Ports

Ensure both devices are on the **same local Wi-Fi / LAN subnet** (not Guest Wi-Fi with AP client isolation enabled) and allow BeamDrop's local ports:

| Port / Protocol | Purpose | Linux UFW | Linux firewalld |
| :--- | :--- | :--- | :--- |
| **`5353 / UDP`** | mDNS local peer discovery | `sudo ufw allow 5353/udp` | `sudo firewall-cmd --permanent --add-service=mdns` |
| **`53317 / TCP`** | Encrypted peer session & transfers | `sudo ufw allow 53317/tcp` | `sudo firewall-cmd --permanent --add-port=53317/tcp` |

After modifying `firewalld`, reload rules with `sudo firewall-cmd --reload`.

---

## 🛡️ Security & Privacy Architecture

| Safeguard | Implementation |
| :--- | :--- |
| **Identity Keys** | Ed25519 keypair persisted securely in OS Keyring (`keyring` crate) with strict peer fingerprint verification. |
| **Transport Encryption** | Ephemeral X25519 ECDH key exchange + HKDF-SHA256 + ChaCha20-Poly1305 / AES-256-GCM authenticated encryption. |
| **Replay Protection** | Strict directional sequence/nonce counters rejecting duplicate or out-of-window frames. |
| **Filesystem Confinement** | Traversal rejection, Windows reserved-name sanitization, symlink escape checks, and atomic `.part` file promotion. |
| **Database Safety** | WAL-mode SQLite (`rusqlite`), parameterized queries, pre-migration backups (`create_migration_backup`), and corrupt DB quarantine. |
| **Content Security Policy** | Strict Tauri v2 CSP (`object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`). |
| **Log & Bundle Privacy** | Automatic redaction of keys, PEM blocks, and tokens across rotating logs and exported diagnostic bundles. |

Deep-dive documentation: [`SECURITY_ARCHITECTURE.md`](SECURITY_ARCHITECTURE.md) and [`walkthrough.md`](walkthrough.md).

---

## 🗂️ Project Structure

```text
Local-Send-Desktop/
├── .github/workflows/
│   ├── ci.yml                              # Ubuntu .deb + Windows .exe CI build & validation
│   └── release.yml                         # Release build, SHA-256 checksums & draft publishing
├── docs/
│   ├── assets/
│   │   ├── beamdrop-live-banner.svg        # Animated hero peer-to-peer LAN tunnel diagram
│   │   ├── beamdrop-how-it-works-live.svg  # Animated 4-stage pipeline & wire sequence SVG
│   │   └── beamdrop-architecture-live.svg  # Animated Tauri 2 + Tokio + Rust + React diagram
│   ├── INSTALLATION_GUIDE.md               # Linux .deb + Windows .exe install, verify & troubleshooting
│   ├── USER_GUIDE.md                       # Pairing, sending, folders & troubleshooting guide
│   ├── DEVELOPER_GUIDE.md                  # Build pipeline, signing & updater manifest spec
│   ├── REAL_WORLD_TEST_CHECKLIST.md        # Multi-device LAN & crash-recovery QA checklist
│   └── RELEASE_CHECKLIST.md                # Pre-release QA & security sign-off checklist
├── public/
│   └── beamdrop-icon.svg                   # Vector application emblem
├── scripts/
│   ├── generate-icons.py                   # Deterministic PNG / ICO / ICNS icon generator
│   └── sync-version.mjs                    # Single-source version synchronization script
├── src/                                    # React 19 + TypeScript + Tailwind v4 frontend
│   ├── components/                         # Common modals, layout, discovery & transfer UI
│   ├── data/releaseInfo.ts                 # Synced version, release notes & license credits
│   ├── pages/                              # Dashboard, Devices, Transfers, History, Settings
│   ├── services/tauriBridge.ts             # Typed Tauri IPC bridge + runtime guards
│   └── stores/                             # Zustand state stores
├── src-tauri/                              # Rust + Tauri 2 native backend
│   ├── icons/                              # Generated 32..512px PNGs, tray-icon, .ico, .icns
│   ├── linux/
│   │   ├── beamdrop.desktop                # Reference FreeDesktop .desktop entry
│   │   └── beamdrop.desktop.hbs            # Tauri .deb desktop entry Handlebars template
│   ├── windows/hooks.nsh                   # NSIS uninstaller cleanup hooks
│   ├── src/                                # Discovery, pairing, crypto, transfers, updater, DB
│   ├── tests/phase9_integration.rs         # Rust end-to-end protocol & security integration tests
│   ├── Cargo.toml                          # Rust deps & release LTO/strip optimization profile
│   └── tauri.conf.json                     # App config, mainBinaryName, CSP & DEB/NSIS rules
├── tests/                                  # Vitest integration & Phase 8 helper unit tests
├── version.json                            # Canonical version & identity metadata
└── LICENSE                                 # MIT License
```

---

## 🛠️ Development & Testing

```bash
# 1. Install frontend dependencies
npm ci

# 2. Start web preview dev server (http://localhost:3000)
npm run dev

# 3. Synchronize version metadata across version.json, package.json, Cargo.toml, tauri.conf.json
npm run version:sync

# 4. Run frontend type-check, unit/integration tests, and production bundle
npm run lint
npm test
npx tsx --test tests/phase8_ui_helpers.test.ts
npm run build

# 5. Run Rust unit & integration tests + Clippy (requires Rust toolchain)
cd src-tauri
cargo test --all-targets
cargo clippy --all-targets -- -D warnings

# 6. Launch full native Tauri desktop app in dev mode
npx @tauri-apps/cli@^2.0.0 dev
```

For signing keys, updater server `latest.json` hosting, and multi-OS bundling details, read [`docs/DEVELOPER_GUIDE.md`](docs/DEVELOPER_GUIDE.md).

---

## ❓ Troubleshooting

<details>
<summary><strong>📡 Nearby devices do not appear automatically</strong></summary>

1. Verify both devices are on the **same Wi-Fi / LAN subnet** (disable router AP/client isolation and Guest Wi-Fi).
2. Permit **UDP `5353`** (mDNS) and **TCP `53317`** in your firewall.
3. Click **Add Device** in **Trusted Devices** to connect directly by local IP address (`192.168.x.x:53317`).

</details>

<details>
<summary><strong>🐧 System tray icon missing on Ubuntu / GNOME Wayland</strong></summary>

Install `libayatana-appindicator3-1` and enable the **AppIndicator and KStatusNotifierItem Support** GNOME Shell extension:
```bash
sudo apt install libayatana-appindicator3-1 gnome-shell-extension-appindicator
```

</details>

<details>
<summary><strong>🐧 Linux `.deb` launcher or shared library troubleshooting</strong></summary>

1. Verify the installed binary and package contents (package name is `beam-drop`, executable is `beamdrop`):
   ```bash
   command -v beamdrop
   dpkg -L beam-drop
   ```
2. Check for missing shared libraries:
   ```bash
   ldd "$(command -v beamdrop)" | grep "not found"
   ```
3. Inspect and validate the installed desktop entry:
   ```bash
   cat /usr/share/applications/BeamDrop.desktop
   desktop-file-validate /usr/share/applications/BeamDrop.desktop
   ```
4. Launch `beamdrop` directly from a terminal to see any runtime errors on stderr.

</details>

<details>
<summary><strong>⚠️ `libwebkit2gtk-4.1-dev` missing during `.deb` build on older Debian/Ubuntu</strong></summary>

Tauri 2 requires WebKitGTK `4.1` (`libwebkit2gtk-4.1-dev` / `libwebkit2gtk-4.1-0`), available natively on Ubuntu `22.04+`, Debian `12 (Bookworm)+`, and Pop!_OS `22.04+`. Run `sudo apt update` before installing build dependencies.

</details>

---

## 📄 License

Released under the [MIT License](LICENSE). Copyright © 2026 BeamDrop Contributors.
