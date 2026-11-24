# BeamDrop User Guide

This guide explains how to discover devices, pair securely, send and receive files/folders, inspect history, manage updates, and troubleshoot BeamDrop.

---

## 1. First Launch & Setup Wizard

On initial launch, BeamDrop displays a 5-step onboarding walkthrough:
1. **Welcome**: Overview of local-only peer-to-peer sharing.
2. **Device Identity & Download Folder**: Set your visible broadcast name and default save directory (default `~/Downloads/BeamDrop`).
3. **Network & Firewall Permissions**: Explains UDP `5353` (mDNS) and TCP `53317`.
4. **Security & Privacy**: Explains QR verification, identity pinning, and SHA-256 verification.
5. **Ready**: Jump straight to **Dashboard** or **Pair New Device (QR)**.

You can skip setup at any time or replay it later under **Settings -> Replay Setup Wizard**.

---

## 2. Discovering Nearby Devices

- Open **Nearby Devices** or view peers right from the **Dashboard**.
- Devices on the same Wi-Fi/LAN appear automatically via mDNS.
- Use search filters and platform/trust filters to narrow large office networks.
- If multicast discovery is blocked on your subnet, click **Add Device** in the header to target a peer directly by IP address and port (`53317`).

---

## 3. Pairing & Trusted Devices

1. Open **Trusted Devices** -> **Pair via QR Code**.
2. Scan the QR code from a desktop webcam or Android BeamDrop client (or paste the JSON pairing payload manually in **Scan QR**).
3. Compare the 6-digit verification code and Ed25519 key fingerprint shown on both devices before clicking **Accept**.
4. Paired peers persist in local SQLite storage with pinned Ed25519 keys. If a remote peer's key changes unexpectedly while **Strict Peer Identity Pinning** is enabled, BeamDrop blocks the connection and logs a security alert.
5. You can rename or revoke any trusted peer from **Trusted Devices**.

---

## 4. Sending Files & Folders

1. **Select or Drop**:
   - Drag and drop individual files or entire nested folders anywhere onto the BeamDrop window, or use **Select Files** / **Select Folder** (`Ctrl/Cmd+O` and `Ctrl/Cmd+Shift+O`).
2. **Verify Targets**:
   - BeamDrop displays total file count, nested directory count, and total size before sending.
   - Empty folders are preserved cleanly in directory manifests.
3. **Choose Recipient & Send**:
   - Select one or more nearby/trusted devices and start the encrypted stream.

---

## 5. Receiving Files

- Incoming transfer requests display the sender device, name, file/folder tree summary, and total size.
- Click **Accept** to stream into your configured download directory using atomic `.part` temporary files and full SHA-256 verification.
- Auto-accept from verified trusted devices is **disabled by default** and can only be enabled in **Settings -> Security & Privacy** after turning off explicit transfer approval.

---

## 6. Transfer Queue, Recovery & History

- **Active Transfers**: Filter by Active, Queued, Paused, Completed, or Failed. Pause, resume, cancel, reprioritize (`High`, `Normal`, `Low`), or retry interrupted transfers.
- **Transfer History**: Persistent SQLite history with search, status/direction/date filters, file details inspection, one-click reveal in OS file manager, and CSV/JSON export.
- **Analytics**: View transfer volume, speed telemetry, and top local peers.

---

## 7. Security, Privacy & Diagnostics

Under **Settings -> Security & Privacy**:
- Toggle **Hide Device Name in LAN Discovery** to broadcast an anonymized alias.
- Toggle **Allow New Incoming Pairing Requests** off when connected to untrusted public networks.
- Inspect the **Security & Audit** page to verify OS keyring custody, active E2EE sessions, self-test status, and tamper-evident audit logs.

Under **Settings -> Diagnostics**:
- Inspect structured local logs (all private keys, tokens, and secrets are automatically redacted).
- Change verbosity (`ERROR` through `TRACE`), search/filter entries, and copy or export a sanitized diagnostics bundle.

---

## 8. Auto-Updates, Release Channels & About

Under **Settings -> About**:
- View synchronized application version, build number, OS/architecture, protocol version, license, and open-source dependency credits.
- Select a **Release Channel** (`Stable`, `Beta`, or `Development`), configure an **HTTPS Update Endpoint**, and click **Check for Updates**.
- BeamDrop rejects non-HTTPS endpoints, unsigned update packages, and silent version downgrades.
- Click **Release Notes** to review per-version features, security hardening, bug fixes, and known issues.
