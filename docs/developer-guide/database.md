# Database & SQLite

BeamDrop persists local application state in three WAL-mode SQLite databases via bundled `rusqlite` (`0.31`, statically compiled with SQLite bundled so no system SQLite shared library is required).

## Storage Paths (`src-tauri/src/file_system/storage.rs`)

- **Linux**: `$XDG_DATA_HOME/beamdrop/` (fallback `~/.local/share/beamdrop/`)
- **Windows**: `%LOCALAPPDATA%\BeamDrop\`
- **Override (testing/custom environments)**: `BEAMDROP_DATA_DIR` environment variable

## Database Files & Tables

### 1. `beamdrop_data.sqlite` (`src-tauri/src/trusted_devices/storage.rs`)

Stores paired trusted peer certificates:

- `trusted_devices`: `device_id`, `name`, `device_model`, `platform`, `ip_address`, `port`, `public_key`, `fingerprint`, `first_paired_at`, `last_connected_at`, `trust_status`, `key_version`, `verification_status`, `security_warning`.

### 2. `beamdrop_transfers.sqlite` (`src-tauri/src/history/database.rs`)

Stores transfer history, manifests, queue state, and analytics aggregates:

- `schema_migrations`: Tracks sequential schema version migrations
- `transfers`: Session ID, direction, sender/recipient metadata, timestamps, status, total bytes, bytes transferred, average speed, destination directory
- `transfer_files`: Per-file names, normalized relative paths, sizes, MIME types, SHA-256 checksums, statuses
- `transfer_devices`: Peer endpoints associated with transfers
- `transfer_queue`: Active priority queue order and state
- `transfer_statistics`: Rollup counters and metrics

### 3. `beamdrop_security.sqlite` (`src-tauri/src/audit/repository.rs`)

Stores local security posture metadata and redacted audit events:

- `schema_migrations`: Security DB schema versioning
- `security_audit_logs`: Timestamped, severity-tagged, redacted security events (`DevicePaired`, `AuthFailed`, `IdentityChangeDetected`, `ReplayAttemptDetected`, `FilesystemBlocked`, `KeyRotated`, etc.)
- `identity_metadata`: Public Ed25519 fingerprint, algorithm, `key_version`, creation/rotation timestamps (no private keys)
- `security_settings`: Persisted toggles from `PrivacyManager` (`hide_device_name`, `discovery_enabled`, `allow_incoming_pairing`, `require_transfer_approval`, `auto_accept_from_trusted`, `strict_identity_pinning`, `download_directory`, `notifications_enabled`)
- `revoked_devices`: Device IDs revoked via **Trusted Devices**, blocking future silent connections

## Resilience, Backups & Corruption Handling

Before opening a database (`open_resilient_connection` in `history/database.rs` and `audit/repository.rs`):

1. Applies `PRAGMA journal_mode = WAL`, `PRAGMA synchronous = NORMAL`, and `PRAGMA foreign_keys = ON`.
2. Runs `PRAGMA quick_check(1)` to detect corrupt SQLite pages on startup.
3. If corruption is detected, quarantines the broken file alongside a timestamped backup (`*.corrupt.<timestamp>.bak`) and recreates a clean schema instead of crashing at startup.
4. Before applying schema version upgrades (`create_migration_backup`), writes a pre-migration backup (`*.pre_v<N>.<timestamp>.bak`).
