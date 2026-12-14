# Troubleshooting & Diagnostics

Use this guide to resolve common discovery, firewall, packaging, Linux startup, pairing, and transfer issues, or to collect sanitized diagnostics for a bug report.

## 1. Device Not Discovered on Local Network

**Symptoms**: Nearby Devices stays empty even though another computer or phone is running BeamDrop on the same Wi-Fi/LAN.

**Checks**:
- Confirm both devices are on the **same subnet** (for example both `192.168.1.x`) and not separated into a guest Wi-Fi SSID with **AP/Client Isolation** enabled.
- Verify **Enable Network Discovery** is enabled in **Settings -> Network** and **Settings -> Security & Privacy**.
- Click **Scan Network** (`refresh_devices`) in **Nearby Devices**.
- Check whether mDNS UDP port `5353` is blocked by a firewall or corporate VPN split-tunnel.
- **Workaround**: Click **Add Device** and enter the peer's IP address and TCP port (`53317`) directly.

## 2. Firewall Blocking Ports `53317` (TCP) or `5353` (UDP)

**Symptoms**: Devices fail `ping_device_ip`, time out while connecting, or never receive `IncomingTransferModal`.

**Linux (`ufw`)**:

```bash
sudo ufw allow 5353/udp comment "BeamDrop mDNS discovery"
sudo ufw allow 53317/tcp comment "BeamDrop encrypted LAN transfers"
sudo ufw reload
```

**Linux (`firewalld`)**:

```bash
sudo firewall-cmd --add-port=5353/udp --permanent
sudo firewall-cmd --add-service=mdns --permanent
sudo firewall-cmd --add-port=53317/tcp --permanent
sudo firewall-cmd --reload
```

**Windows Firewall**:
- Ensure BeamDrop is allowed on **Private** networks (Wi-Fi / Ethernet set to Private rather than Public) for inbound TCP `53317` and UDP `5353`.

## 3. Linux Binary (`beamdrop`) Command Not Found After DEB Install

**Symptoms**: Installed the `.deb` package, or upgrading from an older layout, and running `beamdrop` prints `command not found`.

Verify the package and binary installation path:

```bash
command -v beamdrop
dpkg -L beam-drop
```

Expected output from BeamDrop v`1.0.0+` builds:
- `command -v beamdrop` returns `/usr/bin/beamdrop`
- `dpkg -L beam-drop` lists `/usr/bin/beamdrop`, `/usr/share/applications/BeamDrop.desktop`, and icons under `/usr/share/icons/hicolor/*/apps/beamdrop.png`.

If `/usr/bin/beamdrop` is missing, make sure you installed the latest `BeamDrop_1.0.0_amd64.deb` release rather than an outdated archive, then reinstall:

```bash
sudo apt install --reinstall ./BeamDrop_1.0.0_amd64.deb
```

## 4. Missing Shared Libraries on Linux (`ldd`)

**Symptoms**: Binary exists at `/usr/bin/beamdrop`, but launching fails with missing `.so` shared library errors.

Inspect dynamic library resolution:

```bash
ldd /usr/bin/beamdrop | grep -i "not found" || echo "All shared libraries resolved"
```

Verify the Debian runtime dependencies (`libwebkit2gtk-4.1-0`, `libgtk-3-0`, `libayatana-appindicator3-1`, `librsvg2-2`, `xdg-utils`) are installed:

```bash
sudo apt update
sudo apt install -f
```

## 5. Desktop Launcher Icon Missing or `.desktop` File Not Recognized

**Symptoms**: BeamDrop runs from the terminal, but does not show up cleanly in GNOME/KDE application launchers.

Validate the installed desktop entry and refresh system caches:

```bash
desktop-file-validate /usr/share/applications/BeamDrop.desktop
sudo update-desktop-database /usr/share/applications
sudo gtk-update-icon-cache -f /usr/share/icons/hicolor
```

Confirm `/usr/share/applications/BeamDrop.desktop` contains `Exec=beamdrop` and `Icon=beamdrop`.

## 6. WebKitGTK / Wayland / EGL Blank Window or Crash on Linux

**Symptoms**: Launching BeamDrop on Ubuntu/Wayland/NVIDIA produces a blank white window, EGL/DMA-BUF errors, or immediate renderer crash.

BeamDrop sets `WEBKIT_DISABLE_DMABUF_RENDERER=1` automatically in `src-tauri/src/main.rs` before initializing the GUI if that variable is unset. If graphics drivers still fail with Wayland/compositor acceleration, test launching from a terminal with software compositing overrides:

```bash
WEBKIT_DISABLE_COMPOSITING_MODE=1 WEBKIT_DISABLE_DMABUF_RENDERER=1 beamdrop
```

## 7. Startup Rust Panic / Tokio Runtime Context Error

**Symptoms**: Older pre-fix builds panicked on Linux startup at `connection_manager.rs` with `there is no reactor running, must be called from the context of a Tokio 1.x runtime`.

BeamDrop now initializes `AppState::new()` synchronously and spawns background networking inside Tauri's `.setup()` Tokio runtime via `tauri::async_runtime::spawn(...)`. Both `MdnsDiscoveryManager` and `ConnectionManager` guard background task startup with `tokio::runtime::Handle::try_current()`.

If a build fails to launch cleanly on Linux, capture a full backtrace from a terminal:

```bash
RUST_BACKTRACE=full beamdrop
```

## 8. QR Code Scanner Camera Failure

**Symptoms**: Clicking **Scan QR** reports camera permission denied or hardware unavailable.

- Verify OS camera privacy permissions (Windows Camera Privacy Settings / Linux portal permissions) allow desktop access.
- Ensure no other video conferencing application currently holds an exclusive lock on the webcam.
- **Fallback**: Use **Paste Payload** inside **Scan QR** (`QrScannerModal`) together with **Copy Pairing Token** inside **Show My QR** (`PairingModal`).

## 9. Trusted Device Identity Key Change Warning (`Key Changed`)

**Symptoms**: A paired peer shows **Key Changed** in **Trusted Devices** and blocks automatic reconnection.

- This triggers when a peer presents an Ed25519 public key different from the one pinned in `beamdrop_data.sqlite`.
- Common legitimate causes: the peer clicked **Rotate Keys** in **Security & Audit**, reinstalled the OS without keeping its OS keyring, or switched machines using a new profile.
- **Resolution**: Confirm the peer's current fingerprint visually on the physical device (**Security & Audit -> Local Cryptographic Identity**), then click **Verify Fingerprint Manually** in **Trusted Devices**—or **Revoke** and re-pair via QR code.

## 10. Transfer Stuck, Paused, or Interrupted Mid-Transfer

**Symptoms**: Progress stalls or shows an **Interrupted Transfers Detected** banner.

- Check the **Network Performance** card in **Transfers** (`good`, `degraded`, or `congested` link quality) and verify both devices remain awake and on Wi-Fi/Ethernet.
- If a transfer was interrupted, use **Resume Session** (when `.part` verification succeeds) or **Retry Fresh** in the recovery banner.
- Click **Optimize Queue** if multiple transfers are queued behind paused items, or check **Settings -> Performance** for concurrent slot limits (`1–16`).
- Restart the TCP listener cleanly with **Stop Service** -> **Start Service** on the **Dashboard** `NetworkStatusCard`.

## 11. OS Keyring Warning (`Ephemeral RAM Only`)

**Symptoms**: **Security & Audit** displays `OS Keyring Unavailable (Ephemeral RAM Only)`.

- **Linux**: Ensure `gnome-keyring`, `kwallet`, or another Secret Service provider (`org.freedesktop.secrets`) is installed, unlocked at login, and reachable on your D-Bus session.
- **Windows**: Check that the Credential Manager service (`VaultSvc`) is running.
- While in Ephemeral RAM mode, BeamDrop still encrypts traffic normally, but generates a new local identity keypair on next restart (requiring re-verification on paired peers).

## 12. Collecting Logs & Reporting Bugs

BeamDrop writes sanitized rotating logs (`2 MB` max, `2` rotated files) to:

- **Linux**: `~/.local/share/beamdrop/logs/beamdrop.log`
- **Windows**: `%LOCALAPPDATA%\BeamDrop\logs\beamdrop.log`

To export a redacted diagnostics bundle directly from the app:

1. Open **Settings -> Diagnostics**.
2. Optionally adjust the log verbosity level (`ERROR`, `WARN`, `INFO`, `DEBUG`, `TRACE`) while reproducing the issue.
3. Click **Export Diagnostics Bundle** to generate a sanitized JSON report (`DiagnosticsExportBundle`) containing app version, OS/arch, active connection/transfer counts, and redacted recent log entries.
4. Attach the diagnostics bundle (plus `RUST_BACKTRACE=full beamdrop` output if debugging a crash) to a [GitHub Issue](https://github.com/adityaudai1234-blip/Local-Send-Desktop/issues).
