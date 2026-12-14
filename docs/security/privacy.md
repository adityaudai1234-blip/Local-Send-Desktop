# Privacy & Local Storage

BeamDrop operates with zero cloud accounts, zero telemetry servers, and zero analytics trackers. Every state store, audit log, and diagnostic file stays on your own computer.

## Zero Cloud Infrastructure

- **Discovery**: Multicast mDNS (`_beamdrop._tcp.local.`, UDP `5353`) on your local subnet only, plus explicit user-entered LAN IP addresses via **Add Device**.
- **Pairing & Transfers**: Direct peer-to-peer TCP sockets (`53317`) between your devices.
- **Analytics**: Charts on the **Analytics** page are computed locally from `beamdrop_transfers.sqlite`.

## Configurable Privacy Controls

Under **Settings -> Security & Privacy**, `PrivacyManager` persists your preferences in SQLite (`security_settings` table):

| Setting | Default | Effect |
| :--- | :--- | :--- |
| **Hide Device Name** | Off | Broadcasts an anonymized alias on LAN discovery instead of your hostname |
| **Enable Network Discovery** | On | Controls whether `_beamdrop._tcp.local.` mDNS announcements & browsing run |
| **Allow Incoming Pairing Requests** | On | Controls whether peers can initiate new QR pairing handshakes |
| **Require Manual Transfer Approval** | On | Forces `IncomingTransferModal` confirmation before writing received files |
| **Auto-Accept from Trusted Devices** | Off | Optional convenience toggle (disabled automatically whenever manual approval is on) |
| **Strict Identity Key Pinning** | On | Blocks silent connection if a trusted peer's Ed25519 key changes |
| **Download Directory** | `~/Downloads/BeamDrop` | Destination root for all received files and folders |

## Local Storage Locations & SQLite Databases

BeamDrop stores its local SQLite databases and rotating logs under your OS user data directory:

- **Linux**: `$XDG_DATA_HOME/beamdrop/` (typically `~/.local/share/beamdrop/`)
- **Windows**: `%LOCALAPPDATA%\BeamDrop\`

Inside this directory (`src-tauri/src/history/database.rs`, `audit/repository.rs`, `trusted_devices/storage.rs`, `diagnostics/mod.rs`):

| File | Purpose | Security Notes |
| :--- | :--- | :--- |
| `beamdrop_data.sqlite` | Paired `trusted_devices` public certificates & local display names | Public keys and metadata only; private keys live in OS keyring |
| `beamdrop_transfers.sqlite` | Transfer sessions, file manifests, queue state, statistics | WAL mode + `PRAGMA quick_check(1)` corruption quarantine |
| `beamdrop_security.sqlite` | Redacted `security_audit_logs`, `identity_metadata`, `security_settings`, `revoked_devices` | Standard SQLite with secret redaction before write |
| `logs/beamdrop.log` | Rotating application diagnostics (`2 MB` max, `2` rotated files, `0600` on Unix) | Run through `DiagnosticsLogger::sanitize_log_text` |

::: info Standard SQLite vs. Private Key Custody
The SQLite files above are standard SQLite databases (not encrypted with SQLCipher) because they contain **only non-secret metadata**—transfer logs, public Ed25519 keys, security settings, and redacted audit events. Private signing keys never enter SQLite.
:::

## Log & Audit Redaction

Before writing to either `beamdrop_security.sqlite` or `logs/beamdrop.log`, BeamDrop sanitizes text (`DiagnosticsLogger::sanitize_log_text` and audit sanitization helpers) to strip PEM private key blocks, private key fields, shared secrets, and bearer/session tokens.
