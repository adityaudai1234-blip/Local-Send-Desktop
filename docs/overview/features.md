# Implemented Features

Every capability documented on this page is verified directly in the BeamDrop source code (`src/` and `src-tauri/src/`). Where a capability is partial or relies on user/host configuration, that status is explicitly noted.

---

## 1. Local Network Device Discovery

- **Automatic mDNS Discovery**: `MdnsDiscoveryManager` registers `_beamdrop._tcp.local.` over UDP port `5353` using `mdns-sd` and emits `discovery:device-discovered`, `discovery:device-updated`, and `discovery:device-lost` events.
- **Stale Peer Eviction**: Background TTL monitoring checks every 15 seconds and evicts peers unseen for more than `90` seconds.
- **Search & Multi-Facet Filtering**: Filter discovered devices by search query, platform (`All`, `Android`, `macOS`, `Windows`, `Linux`), connection state, and trust status, with Grid and List views.
- **Manual IP Connection Fallback**: Click **Add Device** in the header (or `Devices` view) to probe and connect directly by IP address and port (`53317`) when multicast is blocked.
- **Discovery Privacy**: Enable **Hide Device Name in LAN Discovery** to broadcast an anonymized alias (`BeamDrop Peer XXXX`) or toggle mDNS discovery off entirely.

## 2. Direct Peer-to-Peer Transfers

- **Bidirectional TCP Socket**: Communicates directly over local port `53317` (configurable in `Settings -> Network`) without cloud intermediaries.
- **Multi-Recipient Batch Sends**: Stage files or folders once and dispatch transfers to one or multiple selected devices simultaneously.
- **Drag-and-Drop Anywhere**: Global window drag-and-drop overlay accepts both individual files and directory trees, staging them straight into the transfer queue.

## 3. File & Folder Sharing

- **Recursive Directory Scanner**: `scan_directory` (`src-tauri/src/folders/scanner.rs`) calculates total file count, nested folder count, and total byte size prior to sending, while skipping symbolic links to prevent traversal loops.
- **Empty Folder Preservation**: Directory manifests represent empty subfolders explicitly so the exact folder hierarchy is recreated on the receiving device.
- **Collision-Safe Naming**: If a target filename already exists in the destination directory, BeamDrop automatically appends `(1)`, `(2)`, etc., rather than silently overwriting existing files.

## 4. QR-Code & SAS Device Pairing

- **Ephemeral QR Sessions**: `HandshakeManager` generates single-use `UUIDv4` pairing sessions (`beamdrop-pairing` `v1.0`) expiring after `300` seconds (5 minutes), rendered via `qrcode.react`.
- **Webcam Scanner & Manual JSON Fallback**: Recipients can scan QR codes via webcam (`jsQR`) or paste the JSON pairing payload manually inside **Scan QR**.
- **6-Digit Short Authentication String (SAS)**: Both peers derive a matching 6-digit visual verification code (`000000`–`999999`) from the session ID and both Ed25519 public keys, plus display `XX:XX:...` key fingerprints before trust is accepted.

## 5. End-to-End Secure Communication

- **Ed25519 Identity Keys**: Long-term signing keys (`ed25519-dalek`) are persisted in OS secure storage (`keyring` crate: Linux Secret Service / Windows Credential Manager). Private keys never leave Rust or cross IPC/network boundaries.
- **Ephemeral X25519 + HKDF-SHA256 Sessions**: Each peer session generates fresh X25519 ECDH keys (`x25519-dalek`) and derives four domain-separated directional keys (`BDC1`, `BDC2`, `BDF1`, `BDF2`) via HKDF-SHA256 (`zeroize` cleared on drop).
- **AEAD Authenticated Encryption**: Supports **ChaCha20-Poly1305** and **AES-256-GCM** with strictly monotonic 12-byte nonces, `±120s` clock-skew bounds, UUID replay guards, and automatic `3600s` session expiration.
- **Streaming SHA-256 Integrity**: Every received file computes a streaming SHA-256 digest during `.part` staging and verifies exact byte count + checksum match before atomic finalization.

## 6. Transfer Progress & Multiple Simultaneous Transfers

- **Real-Time Telemetry**: Tracks per-transfer bytes transferred, completion percentage, instantaneous speed (B/s), ETA, active chunk window, and live upload/download speed curves (`ThroughputGraph`).
- **Concurrency & Priority Queue**: `TransferQueue` + `ConcurrencyCoordinator` manage `1–16` simultaneous transfers (`High`, `Normal`, `Low` priority), alongside configurable concurrent file/chunk operations.
- **Adaptive Chunking**: `ThroughputMonitor` and `ChunkBufferPool` dynamically scale chunk windows between `64 KB` and `4 MB` based on throughput and retry conditions.
- **Full Transfer Controls**: Pause, resume, cancel, retry, bulk-select actions, background continuation in system tray, and crash recovery for `.part` transfers.

## 7. Transfer History & Analytics

- **SQLite History Persistence**: Completed, failed, and cancelled transfers persist locally in `beamdrop_transfers.sqlite` (WAL mode).
- **Search, Filter & Inspect**: Filter by direction (`sent`/`received`), status, date range, peer device, and file type; inspect individual file checksums; reveal files in the OS file manager; or export history as **CSV** or **JSON**.
- **Local Analytics Dashboard**: Aggregates bytes sent/received, average LAN speed, transfer success rate, daily volume bars, and top local peers strictly from local SQLite records.

## 8. Trusted Devices & Security Audit Center

- **Identity Pinning & Alerting**: Pinned Ed25519 public keys and `keyVersion` are checked on every handshake (`check_pinned_identity`). Unexpected key changes trigger an `IdentityChangeDetected` alert and block automatic connection.
- **Instant Revocation & Key Rotation**: Revoking a peer immediately terminates active `SecureSession` channels, drops sockets, and removes trust. Users can also rotate their local Ed25519 keypair from **Security & Audit**.
- **Self-Test & Tamper-Logged Audit**: Run `run_security_self_test` and inspect timestamped security audit events in `Security & Audit`.

## 9. Network Monitoring & Desktop Integration

- **Network Communications Service Card**: Live status of port `53317`, local binding IP, active authenticated connections, Tx/Rx byte and frame counters, daemon uptime, and latency telemetry (`ping_device_ip` + heartbeats), plus a Start/Stop Service toggle.
- **Desktop Polish**: System tray menu (`Show/Hide`, `Send Files`, `Send Folder`, `Pause All`, `Resume All`, `Preferences`, `About`, `Quit`), categorized native notifications, Light/Dark/System themes, UI scaling (`85%–125%`), accessibility settings (`Reduced Motion`, `High Contrast`, screen reader live region), and keyboard shortcuts (`?`).
- **Diagnostics & Signed Updater Client**: Sanitized rotating logs (`beamdrop.log`) with JSON bundle export and an HTTPS-only Ed25519 update checker (`Settings -> About`).
