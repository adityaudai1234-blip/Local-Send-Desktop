# Networking & Protocol

BeamDrop separates **local discovery** (UDP multicast mDNS) from **encrypted peer transport** (direct TCP with length-delimited framing).

## Discovery Layer (`src-tauri/src/discovery/mdns.rs`)

- **Library**: `mdns-sd` (`0.11`)
- **Service Name**: `_beamdrop._tcp.local.` over UDP port `5353`
- **Service Properties**: Announces device ID, display name (or anonymized alias when `hideDeviceName` is enabled), OS platform, device model, app version, protocol version (`1.0`), and TCP listening port (`53317`).
- **Stale Eviction**: Discovered peers expire after **90 seconds** without re-announcement, checked every **15 seconds**.
- **Manual Fallback**: Direct IP/port probing via `ping_device_ip` bypasses multicast when mDNS is filtered.

## TCP Daemon & Session Framing (`src-tauri/src/networking/connection_manager.rs`)

- **Listening Port**: `0.0.0.0:53317` (TCP)
- **Concurrency Limit**: `MAX_CONCURRENT_CONNECTIONS = 32`
- **Message Size Guard**: `MAX_CONTROL_MESSAGE_SIZE = 1 MB`
- **Per-Peer Rate Limiting**: `120` control messages per `10` seconds
- **Lifecycle Signals**: Uses `tokio::sync::watch` shutdown broadcast channels and tracks background `JoinHandle` tasks for deterministic cleanup on `stop_network_service` or app exit.
- **Heartbeat & Reconnect**: Maintains peer latency (`latencyMs`) measurements and exponential backoff reconnect logic for known/trusted devices.

## Handshake & Encrypted Framing (`src-tauri/src/security/`)

1. **Identity & Key Exchange**: Peers authenticate using **Ed25519** long-term keys (`ed25519-dalek`) and negotiate ephemeral **X25519** secrets (`x25519-dalek`).
2. **HKDF-SHA256 Key Schedule**: Expands the X25519 shared secret with salt `SHA-256("beamdrop-salt-v1:<session_id>")` into directional keys:
   - `beamdrop/v1/control-c2s` & `beamdrop/v1/control-s2c`
   - `beamdrop/v1/file-c2s` & `beamdrop/v1/file-s2c`
   - `beamdrop/v1/sas` (6-digit human verification code)
3. **AEAD Cipher**: Frames are sealed with `ChaCha20-Poly1305` / `AES-256-GCM` using 12-byte directional prefix + monotonic `u64` nonces (`BDC1`, `BDC2`, `BDF1`, `BDF2`).
4. **Anti-Replay**: Rejects duplicate message IDs, non-monotonic sequences, or timestamps outside a `±120,000 ms` skew window; sessions expire after `3600` seconds.

## Adaptive Transfer Engine

- **Transfer Scheduler (`transfer_scheduler/`)**: Priority queue (`High`, `Normal`, `Low`) with anti-starvation aging boosts.
- **Adaptive Chunking (`adaptive_chunking/`)**: Adjusts chunk payloads between **64 KB and 4 MB** based on measured socket throughput and RTT.
- **Integrity**: Whole-file streaming **SHA-256** verification before renaming `<name>.<short_id>.part` to the final destination file.
- **Mobile Protocol Alignment**: `PAIRING_SPEC.md` and `TRANSFER_PROTOCOL_SPEC.md` in the repository root document the wire-level JSON schemas designed for Android companion parity.
