# Project Structure

```text
Local-Send-Desktop/
├── src/                               # React 19 + TypeScript UI
│   ├── App.tsx                        # Main shell, keyboard shortcuts, drag-and-drop & modals
│   ├── pages/                         # Dashboard, Devices, TrustedDevices, Transfers,
│   │                                  # History, Analytics, SecurityAudit, Settings
│   ├── components/                    # Layout, pairing QR modals, transfer dropzone,
│   │                                  # DeviceDetailsView, NetworkStatusCard, common UI
│   ├── stores/                        # Zustand state stores (8 domain stores)
│   ├── services/tauriBridge.ts        # Typed Tauri IPC bridge + web fallback
│   ├── hooks/useKeyboardShortcuts.ts  # Global desktop shortcut bindings
│   ├── utils/                         # Formatting, drop scanner, UI helpers
│   └── data/releaseInfo.ts            # Version, build number, MIT & OSS notices
│
├── src-tauri/                         # Tauri 2 + Rust backend
│   ├── Cargo.toml                     # Crate dependencies & release profile
│   ├── tauri.conf.json                # Bundle metadata (DEB/NSIS), updater & icons
│   ├── linux/beamdrop.desktop.hbs     # Linux FreeDesktop .desktop template
│   ├── src/
│   │   ├── main.rs                    # Binary entry point + Linux WebKitGTK env guard
│   │   ├── lib.rs                     # Tauri builder, lifecycle hooks, IPC command registration
│   │   ├── services/mod.rs            # AppState composition & shared paths
│   │   ├── commands/                  # Tauri invoke command handlers
│   │   ├── discovery/                 # mDNS service (_beamdrop._tcp.local.)
│   │   ├── networking/                # TCP port 53317 daemon, rate limiters & peer links
│   │   ├── pairing/                   # QR payload lifecycle & SAS verification
│   │   ├── security/                  # Ed25519, X25519, HKDF-SHA256, AEAD, OS keyring
│   │   ├── filesystem_security/       # Path validation, sanitization, restrictive modes
│   │   ├── transfers/                 # Streaming chunk sender/receiver & crash recovery
│   │   ├── adaptive_chunking/         # Dynamic 64 KB – 4 MB chunk sizing
│   │   ├── transfer_scheduler/        # Priority queues & anti-starvation scheduling
│   │   ├── transfer_optimizer/        # Concurrent slot coordination (1–16 slots)
│   │   ├── io_optimizer/              # Buffered disk I/O tuning
│   │   ├── network_optimizer/         # Link quality estimation
│   │   ├── throughput_monitor/        # Live upload/download & RTT tracking
│   │   ├── folders/                   # Recursive folder scanner & metadata
│   │   ├── history/                   # SQLite transfer history DB & statistics
│   │   ├── trusted_devices/           # SQLite trusted peers store
│   │   ├── audit/                     # SQLite security audit log repository
│   │   ├── diagnostics/               # Rotating beamdrop.log & redacted JSON export
│   │   ├── privacy/                   # Local privacy preferences manager
│   │   ├── preferences/               # Theme, window, tray & accessibility prefs
│   │   ├── notifications/             # Categorized desktop notification manager
│   │   ├── system_tray/               # Native tray menu & status sync
│   │   ├── protocol/                  # Wire protocol definitions
│   │   ├── models/                    # Shared Rust data structs
│   │   └── updater/                   # Release metadata & update check scaffold
│   └── tests/                         # Rust integration tests (e.g., phase9_integration.rs)
│
├── tests/                             # Frontend Vitest + Node tsx tests
├── scripts/sync-version.mjs           # Syncs version.json -> package.json, Cargo.toml, tauri.conf.json
├── version.json                       # Single source of truth for app version & build number
├── .github/workflows/
│   ├── ci.yml                         # Frontend checks, Rust tests, Clippy, DEB & EXE builds
│   ├── release.yml                    # Tag/manual release gate + DEB/EXE GitHub Releases
│   └── docs.yml                       # VitePress GitHub Pages deployment
└── docs/                              # VitePress documentation site + legacy markdown specs
```
