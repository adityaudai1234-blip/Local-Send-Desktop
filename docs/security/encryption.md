# End-to-End Encryption

Every authenticated peer connection in BeamDrop derives fresh ephemeral session keys and authenticates/encrypts both control messages and file payloads over TCP port `53317`.

## Cryptographic Primitives

BeamDrop's Rust security module (`src-tauri/src/security/` and `src-tauri/Cargo.toml`) uses audited RustCrypto and Dalek crates:

| Layer | Algorithm / Crate | Role |
| :--- | :--- | :--- |
| **Long-Term Identity** | `Ed25519` (`ed25519-dalek`) | Authenticates peer identity during pairing and handshakes; pinned in `trusted_devices` |
| **Ephemeral Key Exchange** | `X25519` (`x25519-dalek`) | Per-session Diffie-Hellman key agreement providing forward secrecy |
| **Key Derivation** | `HKDF-SHA256` (`hkdf` + `sha2`) | Expands shared secret into four directional symmetric keys plus a 6-digit SAS code |
| **Authenticated Encryption** | `ChaCha20-Poly1305` (`chacha20poly1305`) / `AES-256-GCM` (`aes-gcm`) | AEAD confidentiality and integrity protection for control frames and file chunks |
| **Memory Hygiene** | `Zeroize` / `ZeroizeOnDrop` (`zeroize`) | Automatically overwrites derived key buffers in RAM when sessions drop |
| **File Integrity** | `SHA-256` (`sha2`) | End-to-end whole-file digest verified before promoting `.part` staging files |

## HKDF-SHA256 Domain Separation

During an X25519 handshake (`src-tauri/src/security/key_derivation.rs`), BeamDrop hashes `beamdrop-salt-v1:<session_id>` with SHA-256 as the HKDF salt and derives five independent outputs using distinct domain-separation info strings:

- `beamdrop/v1/control-c2s` — 32-byte key for initiator → responder control frames
- `beamdrop/v1/control-s2c` — 32-byte key for responder → initiator control frames
- `beamdrop/v1/file-c2s` — 32-byte key for initiator → responder file data chunks
- `beamdrop/v1/file-s2c` — 32-byte key for responder → initiator file data chunks
- `beamdrop/v1/sas` — 4 bytes reduced modulo `1,000,000` (`{:06}`) for the human visual 6-digit Short Authentication String

Because initiator and responder assign `tx`/`rx` symmetrically from opposite sides, control and file streams never reuse the same key or nonce namespace.

## Deterministic Domain-Prefixed Nonces

Session AEAD messages use 12-byte nonces combining a 4-byte channel direction tag and a strictly monotonic 64-bit counter (`u64`):

- `BDC1` / `BDC2` — Control channel directional nonces
- `BDF1` / `BDF2` — File data channel directional nonces

Strict monotonic sequence numbers prevent nonce reuse within any session.

## Anti-Replay & Session Lifetime Controls

- **Replay Guard**: Signed/authenticated messages enforce sequence progression, message ID uniqueness, and a **±120,000 ms (120-second)** timestamp skew window. Out-of-window or replayed packets are rejected and recorded as `ReplayAttemptDetected` or `InvalidMessageRejected` in the security audit log.
- **Session Expiration**: Active encrypted peer sessions expire after **3600 seconds (1 hour)** and require fresh ephemeral key negotiation upon reconnection.
- **Control Plane Hardening (`connection_manager.rs`)**: Caps incoming control payloads at **1 MB (`MAX_CONTROL_MESSAGE_SIZE`)**, enforces **120 messages / 10 seconds** per peer rate limiting, and bounds concurrent socket links at **32 peers (`MAX_CONCURRENT_CONNECTIONS`)**.
