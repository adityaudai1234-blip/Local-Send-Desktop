# Trusted Devices

The **Trusted Devices** view (`src/pages/TrustedDevices.tsx`) manages your pinned peers, cryptographic trust status, identity change warnings, and access revocation.

## What Makes a Device Trusted

When you pair using [QR Pairing](/user-guide/pairing), BeamDrop records the peer's:

- Unique `deviceId`
- Ed25519 public key and computed `fingerprint`
- `keyVersion` (incremented whenever keys rotate)
- Network endpoint (`ipAddress`, `port`), device model, and platform
- First paired and last authenticated timestamps

Trust records live locally inside `beamdrop_data.sqlite` (`trusted_devices` table).

## Managing Trusted Peers

Each peer card in **Trusted Devices** shows verification status (`Verified` or `Key Changed`), channel E2EE status (`Active Verified` or `Idle`), key version (`v1`, `v2`, …), and last authentication time:

- **Rename**: Click the edit icon next to a peer's name to customize its local display label (`rename_trusted_device`).
- **Specs**: Open the **Trust Certificate** modal to inspect the full `deviceId`, Ed25519 public key, fingerprint, key version, and first-paired timestamp.
- **Reconnect**: Trigger `reconnect_trusted_device` to re-establish an authenticated X25519 encrypted session with that peer over TCP port `53317`.

## Strict Identity Pinning & Key Change Warnings

By default (`strictIdentityPinning = true`), BeamDrop pins each paired peer's Ed25519 public key (Trust On First Use + strict pinning).

If a previously paired device presents a different Ed25519 key (for example because the peer rotated its identity key in **Security & Audit**, reinstalled its OS without restoring its keyring, or someone is attempting impersonation):

1. BeamDrop flags the peer with **Key Changed (`identity_changed`)**, blocks silent reconnection, and logs `IdentityChangeDetected` in the security audit log.
2. Verify the peer's new fingerprint directly on the physical device or in **Security & Audit** before trusting it.
3. Click **Verify Fingerprint Manually** only after confirming the new fingerprint matches the real peer.

## Revoking a Device

Click **Revoke** on any trusted device card (or **Revoke & Forget Device** in **Device Details**):

1. Optionally enter a revocation reason for the local security audit log.
2. Confirm **Revoke Access Now**.
3. BeamDrop immediately disconnects active E2EE sessions, cancels active transfers for that peer, deletes its trust entry, records its ID in `revoked_devices`, and writes a `DeviceRevoked` audit event.

Once revoked, a peer must complete a fresh QR pairing handshake before it can authenticate again.
