# Development Setup & Build

This guide covers setting up a local development environment for the BeamDrop desktop application across Linux and Windows.

## Prerequisites

- **Node.js 22+** and **npm**
- **Rust toolchain (`stable`)** with `clippy` and `rustfmt` (`rustup component add clippy rustfmt`)
- **Tauri CLI v2** (`npx @tauri-apps/cli@^2.2.0`)

### Additional Linux System Libraries (Ubuntu / Debian)

```bash
sudo apt-get update
sudo apt-get install -y \
  libwebkit2gtk-4.1-dev \
  libgtk-3-dev \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev \
  patchelf \
  desktop-file-utils
```

### Windows Prerequisites

- **Microsoft C++ Build Tools** (Visual Studio 2022 Desktop development with C++)
- **WebView2 Runtime** (pre-installed on Windows 10/11)

## Running in Development Mode

1. Clone the repository and install frontend dependencies:

   ```bash
   git clone https://github.com/adityaudai1234-blip/Local-Send-Desktop.git
   cd Local-Send-Desktop
   npm ci
   ```

2. Synchronize version metadata from `version.json` if needed:

   ```bash
   npm run version:sync
   ```

3. Launch the Tauri desktop app in dev mode (starts Vite on port `3000` + compiles Rust backend):

   ```bash
   npx @tauri-apps/cli@^2.2.0 dev
   ```

   Or run only the React frontend in browser preview mode (`!isTauriEnvironment()`):

   ```bash
   npm run dev
   ```

## Production Desktop Builds

BeamDrop CI and Release workflows build only two native installers: **Linux `.deb` (`amd64`)** and **Windows `.exe` (`x64` NSIS)**.

### Linux Debian Package (`.deb`)

```bash
npm run build
npx @tauri-apps/cli@^2.2.0 build --bundles deb
```

Output is generated under:
`src-tauri/target/release/bundle/deb/BeamDrop_<version>_amd64.deb`

### Windows NSIS Installer (`.exe`)

```powershell
npm run build
npx @tauri-apps/cli@^2.2.0 build --bundles nsis
```

Output is generated under:
`src-tauri/target/release/bundle/nsis/BeamDrop_<version>_x64-setup.exe`

## Version Synchronization (`version.json`)

The release version and build number live in `version.json`. Running `node scripts/sync-version.mjs` updates `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, and `src/data/releaseInfo.ts` consistently.
