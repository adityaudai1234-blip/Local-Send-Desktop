# Security Overview

BeamDrop is designed around explicit local consent, strong peer identity verification, end-to-end encrypted local sockets, and strict defensive filesystem handling. All cryptographic logic and key custody stay strictly inside the Rust backend (`src-tauri/src/security/`, `src-tauri/src/filesystem_security/`, `src-tauri/src/audit/`).

## Security Principles & Trust Boundaries

1. **Private Keys Stay in Rust + OS Keyring**: The React frontend never handles private signing keys or raw session encryption keys. Frontend invoke commands receive public keys, fingerprints, verification state, and redacted audit events only.
2. **Local-Only Architecture**: No cloud relays, telemetry servers, or remote authentication services exist. Traffic crosses only your local LAN/Wi-Fi adapter.
3. **TOFU Identity Key Pinning**: Pairing pins each peer's Ed25519 public key in local SQLite (`trusted_devices`) and raises a blocking `IdentityChangeDetected` warning if a peer's key unexpectedly changes.
4. **Secure Failure Over Silent Fallback**: If the OS keyring service cannot be accessed, BeamDrop falls back to ephemeral in-memory keys rather than writing unencrypted private keys to disk.

::: info Independent Audit Status
BeamDrop has **not** yet undergone a third-party external cryptographic security audit. Its encryption, key management, path sanitization, and replay defenses are verified by internal Rust unit/integration tests and the in-app **Run Security Self-Test** suite (`Security & Audit` tab).
:::

## OS Keyring Custody & Ephemeral Fallback

BeamDrop uses the `keyring` crate (`src-tauri/src/security/key_store.rs`) to persist the device's long-term Ed25519 identity keypair:

| Operating System | Primary Key Custody Backend |
| :--- | :--- |
| **Linux** | Secret Service (`libsecret` / GNOME Keyring / KWallet) |
| **Windows** | Windows Credential Manager |

If the OS keyring daemon is locked, missing (for example on a headless or minimal desktop environment), or refuses access:

- BeamDrop logs a warning, displays the **OS Keyring Unavailable (Ephemeral RAM Only)** banner in **Security & Audit**, and holds a session-only Ed25519 keypair in RAM.
- Private keys are **never** written in plaintext to configuration files or SQLite.

## Key Rotation & Revocation

From **Security & Audit -> Local Cryptographic Identity**:

- Click **Rotate Keys** (`rotate_device_keys`) to generate a fresh Ed25519 identity keypair, increment `keyVersion`, and compute a new key fingerprint. Previously paired peers will detect a key change until re-verified.
- Click **Revoke** on any peer in **Trusted Devices** (`revoke_device`) to terminate its active encrypted channels, cancel transfers, remove trust, add it to `revoked_devices`, and require a fresh QR handshake.

## On-Device Security Self-Test

In **Security & Audit**, click **Run Security Self-Test** (`run_security_self_test`) to verify local cryptographic primitives, replay defenses, path sanitization rules, and key storage posture directly on your machine.
