# Architecture Overview

BeamDrop is a desktop application built with **Tauri 2**, pairing a **React 19 + TypeScript + Tailwind CSS v4 + Zustand** frontend (`src/`) with an asynchronous **Rust + Tokio + SQLite** backend (`src-tauri/`).

<div class="bd-diagram-frame" style="margin: 1.5rem 0;">
  <img src="/diagrams/beamdrop-architecture-live.svg" alt="BeamDrop architecture diagram showing React UI, Tauri IPC bridge, Rust managers, cryptography, mDNS discovery, TCP transport, and SQLite" />
</div>

## Process & Threading Model

### Synchronous Startup vs. Tokio Runtime Context

1. **`src-tauri/src/main.rs`**: Sets `WEBKIT_DISABLE_DMABUF_RENDERER=1` on Linux if unset to prevent WebKitGTK 4.1 DMA-BUF / EGL startup failures on Wayland/Linux desktops, then calls `beamdrop_lib::run()`.
2. **`AppState::new()` (`src-tauri/src/services/mod.rs`)**: Initializes SQLite connections, settings, `TransferManager`, `TrustedDevicesManager`, `SecurityManager`, `DiagnosticsLogger`, and `ConnectionManager` synchronously on the main thread **without** calling Tokio APIs prematurely.
3. **`tauri::Builder::setup()` (`src-tauri/src/lib.rs`)**: Launches `ConnectionManager::start(...)` and `MdnsDiscoveryManager` inside Tauri's active Tokio 1.x runtime via `tauri::async_runtime::spawn(...)`. Both managers guard background task creation with `tokio::runtime::Handle::try_current()`.

### System Tray & Window Lifecycle

Closing or minimizing the main window respects `minimize_to_tray_on_close` and `minimize_to_tray_on_minimize`. Only when terminating the application completely does `lib.rs` invoke `prepare_safe_shutdown()`, `ConnectionManager::request_shutdown()`, and `MdnsDiscoveryManager::shutdown_sync()`.

## Frontend–Backend Boundary

- **Frontend (`src/services/tauriBridge.ts`)**: Typed wrapper over Tauri `invoke` commands and `listen` event subscriptions, with clean fallback behavior when running in standalone browser dev/test mode (`!isTauriEnvironment()`).
- **State Management (`src/stores/`)**: Eight Zustand stores (`appStore`, `deviceStore`, `connectionStore`, `pairingStore`, `transferStore`, `securityStore`, `performanceStore`, `settingsStore`) subscribe to Rust backend events such as `navigate-tab`, `tray_action`, `device-connected`, and transfer updates.
- **IPC Commands (`src-tauri/src/commands/`)**: Over 100 registered `#[tauri::command]` handlers exposed in `src-tauri/src/lib.rs`.
- **Strict Custody Boundary**: Private Ed25519 keys and raw X25519/HKDF session keys never cross IPC to React; only public keys, fingerprints, session metadata, and redacted logs are exposed.
