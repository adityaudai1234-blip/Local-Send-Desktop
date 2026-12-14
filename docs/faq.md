# Frequently Asked Questions

Search any question below using the header search bar (`Ctrl/Cmd + K`) or browse by topic.

## Does BeamDrop work without an internet connection?

**Yes.** BeamDrop requires zero internet connectivity, zero cloud accounts, and zero external servers. As long as your devices can reach each other over the same Wi-Fi router, Ethernet LAN, or personal hotspot, discovery (`_beamdrop._tcp.local.`), QR pairing, encryption handshakes, and file transfers work completely offline.

## Are my files uploaded to any cloud server?

**No.** Every control frame and encrypted file chunk travels over a direct TCP socket (`53317`) between the sending device and the receiving device. No third-party relay or analytics endpoint receives file data or transfer logs.

## How do I verify a paired device?

1. Open **Trusted Devices** and use **Show My QR** + **Scan QR** (or paste the JSON pairing token).
2. Compare the **6-digit Visual Verification Code** (SAS) and **Key Fingerprint** on both devices before clicking **Accept & Trust Device**.
3. Afterward, you can inspect any peer's pinned Ed25519 certificate in **Trusted Devices -> Specs** or **Device Details -> Verify Identity**.

## What if mDNS discovery fails on my Wi-Fi?

Enterprise, school, hotel, or guest Wi-Fi networks often enable **AP/Client Isolation** or block multicast UDP port `5353`. You can bypass mDNS discovery in two ways:

- Click **Add Device** in **Nearby Devices** and enter the peer's LAN IP address and port (`53317`) manually.
- Use **Show My QR** / **Scan QR** (`PairingModal`), which encodes the peer's IP address and port directly inside the pairing payload.

## How are transfers encrypted?

Each peer connection establishes an ephemeral **X25519** Diffie-Hellman shared secret authenticated by long-term **Ed25519** device keys. **HKDF-SHA256** derives separate directional keys (`control-c2s`, `control-s2c`, `file-c2s`, `file-s2c`) and a 6-digit SAS code. Payloads are sealed using **ChaCha20-Poly1305** / **AES-256-GCM** with deterministic 12-byte domain-prefixed nonces (`BDC1/2`, `BDF1/2`), `±120s` anti-replay protection, 3600-second session lifetimes, and `zeroize` memory scrubbing. Whole-file **SHA-256** verification checks file integrity before final promotion. See [End-to-End Encryption](/security/encryption).

## Where are downloaded files stored?

By default, BeamDrop saves received files and folders inside:

- **Linux**: `~/Downloads/BeamDrop`
- **Windows**: `%USERPROFILE%\Downloads\BeamDrop`

You can change the destination folder anytime in **Settings -> Transfers** or **Settings -> Security & Privacy**. In-flight writes stream to `.part` temporary files and never overwrite existing files with the same name (collisions rename automatically, such as `document (1).pdf`).

## Can I send entire folders?

**Yes.** Click **Select Folder** on the Dashboard, press `Ctrl/Cmd + Shift + O`, choose **Send Folder** from the system tray, or drag a folder directly onto the BeamDrop window or a device card. BeamDrop recursively scans nested subdirectories, normalizes relative paths, preserves empty directories, and skips symlinks for safety.

## What platforms are supported?

Official desktop installers are built and validated in CI/Release workflows for:

- **Linux (`x86_64` / `amd64`)**: `.deb` package (`BeamDrop_1.0.0_amd64.deb`) for Ubuntu and Debian derivatives.
- **Windows (`x64`)**: NSIS `.exe` installer (`BeamDrop_1.0.0_x64-setup.exe`) for Windows 10 and Windows 11.

*(Protocol specs in `PAIRING_SPEC.md` and `TRANSFER_PROTOCOL_SPEC.md` also document cross-device compatibility design for companion mobile clients; macOS installers are not currently packaged in releases.)*

## Is BeamDrop open source?

**Yes.** BeamDrop is licensed under the **MIT License**. Full source code, issue tracking, and automated build/release workflows are available on [GitHub](https://github.com/adityaudai1234-blip/Local-Send-Desktop).

## Why does my computer ask for firewall permissions?

BeamDrop listens locally on **TCP port `53317`** for encrypted transfers and uses **UDP port `5353`** for mDNS peer discovery. Allowing these ports on your **Private / Home LAN firewall** lets nearby devices discover your computer and initiate direct transfers. See [Firewall Setup](/troubleshooting/#_2-firewall-blocking-ports-53317-tcp-or-5353-udp).

## How do I completely uninstall BeamDrop?

- **Ubuntu / Debian**:
  ```bash
  sudo apt remove beam-drop
  # Optional: remove local SQLite databases and rotating logs
  rm -rf ~/.local/share/beamdrop
  ```
- **Windows**: Open **Settings -> Apps -> Installed apps**, uninstall **BeamDrop**, and optionally remove `%LOCALAPPDATA%\BeamDrop\`.

Uninstalling does **not** delete files you previously received in `~/Downloads/BeamDrop` (`%USERPROFILE%\Downloads\BeamDrop`).
