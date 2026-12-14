# First Launch Guide

Follow this end-to-end walkthrough to launch BeamDrop, complete initial setup, pair two devices securely, and complete your first encrypted file or folder transfer.

---

## 1. Install BeamDrop

Install BeamDrop on both devices that will participate in the transfer. See the [Installation Guide](/getting-started/installation) for `.deb` (Ubuntu/Debian) and `.exe` (Windows) instructions.

## 2. Launch the Application

- **Ubuntu / Debian**: Click **BeamDrop** in your application launcher or run `beamdrop` from a terminal (never as `root`).
- **Windows**: Open **BeamDrop** from the Start Menu or Desktop shortcut.

On first launch, BeamDrop automatically opens the **5-step Setup Wizard** (`OnboardingModal`):
1. **Welcome**: Introduces local-only peer-to-peer transfers over your LAN.
2. **Device Identity & Download Folder**: Customize your broadcast device name and default save directory (defaults to `~/Downloads/BeamDrop` on Linux or `%USERPROFILE%\Downloads\BeamDrop` on Windows).
3. **Network & Firewall Permissions**: Summarizes mDNS (`UDP 5353`) and encrypted TCP (`53317`) port usage.
4. **Security & Privacy**: Explains QR pairing, Ed25519 identity pinning, and SHA-256 verification.
5. **Ready**: Lets you jump directly to **Dashboard** or open **Pair New Device (QR)**.

*(You can skip setup at any time or replay it later via **Settings → Replay Setup Wizard**.)*

## 3. Connect Both Devices to the Same Local Network

Ensure both devices are connected to the **same local Wi-Fi network or Ethernet subnet**.
- Avoid Guest Wi-Fi networks with AP/client isolation enabled, which block UDP multicast and direct LAN sockets.
- On Windows, allow **Private network** access if Windows Defender Firewall prompts on first launch.

## 4. Discover Available Devices

- Open **Dashboard** or **Nearby Devices** (`Ctrl+D` on Linux/Windows).
- BeamDrop automatically starts `MdnsDiscoveryManager` to broadcast your device alias and discover nearby peers on UDP `5353`.
- If a device on the same LAN does not appear automatically (for example, multicast is filtered by a router), click **Add Device** in the header and enter the peer's local IP address and port (`53317`).

## 5. Pair Devices Using QR Code & 6-Digit SAS

mDNS discovery alone does **not** grant transfer trust. Before establishing an authenticated session:

1. On **Device A**, open **Trusted Devices → Show My QR** (or click **Pair Device** on the Dashboard). BeamDrop generates an ephemeral QR session valid for **300 seconds**.
2. On **Device B**, open **Trusted Devices → Scan QR**, then scan the QR code with a webcam (`jsQR`) or paste the JSON pairing payload manually.
3. Verify that the **6-digit visual verification code (SAS)** and Ed25519 key fingerprint match on both devices.
4. On **Device A**, click **Accept & Trust** in the incoming pairing request prompt. Both devices pin each other's Ed25519 public key in local SQLite storage.

## 6. Select Files or Folders

You can stage items for sending in three ways:
- **Drag and Drop**: Drag files or entire folder trees anywhere onto the BeamDrop window, or directly onto a device card in **Nearby Devices**.
- **Keyboard Shortcuts**: Press `Ctrl+O` to pick files or `Ctrl+Shift+O` to pick a folder.
- **Dashboard Dropzone**: Click **Select Files** or **Select Folder** inside **Send Files** on the Dashboard.

Before sending, BeamDrop calculates total size, file count, and nested folder count (including empty folders).

## 7. Start a Transfer

1. Select one or more target devices from your nearby or trusted peers.
2. Optionally choose transfer priority (`High`, `Normal`, or `Low`).
3. Click **Send** to dispatch a `TRANSFER_REQUEST`.
4. On the receiving device, review the incoming request modal (`IncomingTransferModal` — showing sender name, IP, file list, total size, and 60-second timer) and click **Accept & Receive**.

## 8. Monitor Transfer Progress

- Switch to **Transfers** (`Ctrl+T`) to inspect live byte progress, speed (B/s), remaining ETA, active chunk window (`64 KB – 4 MB`), and the real-time upload/download **Throughput Graph**.
- You can **Pause**, **Resume**, **Cancel**, or reprioritize active transfers at any time.
- Once streaming completes, BeamDrop verifies the exact byte count and **SHA-256** checksum, atomically promotes the `.part` file into your download folder, triggers a desktop notification, and logs the session in **History** (`Ctrl+H`).
