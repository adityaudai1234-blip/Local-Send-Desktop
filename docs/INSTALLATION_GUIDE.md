# BeamDrop Installation & Package Verification Guide

This guide covers installing, verifying, troubleshooting, configuring local firewalls for, and cleanly uninstalling **BeamDrop** (`com.beamdrop.app`) on **Ubuntu / Debian Linux** and **Windows**.

---

## Before Installing: Verifying Package Integrity

Always verify downloaded installers against the published `SHA256SUMS` checksum file before running them:

```bash
# Ubuntu / Debian Linux
sha256sum -c SHA256SUMS-linux-amd64.txt
```

```powershell
# Windows PowerShell
Get-FileHash .\BeamDrop_1.0.0_x64-setup.exe -Algorithm SHA256
```

---

## 1. Ubuntu / Debian Linux (`.deb`)

### Package Identity Summary
- **Installer File**: `BeamDrop_<version>_amd64.deb` (e.g., `BeamDrop_1.0.0_amd64.deb`)
- **Debian Package Name (`apt` / `dpkg`)**: `beam-drop`
- **Installed Executable**: `/usr/bin/beamdrop` (command: `beamdrop`)
- **Desktop Launcher Entry**: `/usr/share/applications/BeamDrop.desktop`

> **Important**: The Debian package name is `beam-drop`, while the command-line executable is `beamdrop` (not `beam-drop`).

### Runtime Dependencies
Declared in the `.deb` package metadata and installed automatically by `apt`:
- `libwebkit2gtk-4.1-0`
- `libgtk-3-0`
- `libayatana-appindicator3-1`
- `librsvg2-2`
- `xdg-utils`

### Install

```bash
sudo apt update
sudo apt install ./BeamDrop_1.0.0_amd64.deb
```

*(APT may show `Notice: Download is performed unsandboxed as root as file couldn't be accessed by user '_apt'.` when installing a local `.deb` from your home/Downloads directory—this is a harmless local-file notice.)*

### Launch

From a terminal (never run as `root` / `sudo`):

```bash
beamdrop
```

Or click **BeamDrop** in your Ubuntu application launcher.

### Verify Installation

```bash
command -v beamdrop
dpkg -L beam-drop
```

Expected output includes `/usr/bin/beamdrop`, `/usr/share/applications/BeamDrop.desktop`, and `/usr/share/icons/hicolor/*/apps/beamdrop.png`.

### Uninstall

```bash
sudo apt remove beam-drop
```

User configuration and databases remain safely in `~/.local/share/beamdrop` (`$XDG_DATA_HOME/beamdrop`), and received files in `~/Downloads/BeamDrop` are never deleted automatically.

### Troubleshooting (Linux)

1. **Inspect missing shared libraries**:
   ```bash
   ldd "$(command -v beamdrop)"
   # Check specifically for missing libraries:
   ldd "$(command -v beamdrop)" | grep "not found"
   ```
   If anything is missing, reinstall runtime dependencies:
   ```bash
   sudo apt install --reinstall libwebkit2gtk-4.1-0 libgtk-3-0 libayatana-appindicator3-1 librsvg2-2 xdg-utils
   ```
2. **Inspect the desktop launcher entry**:
   ```bash
   cat /usr/share/applications/BeamDrop.desktop
   desktop-file-validate /usr/share/applications/BeamDrop.desktop
   ```
   Confirm `Exec=beamdrop` and `Icon=beamdrop` match `/usr/bin/beamdrop` and the installed `beamdrop.png` icons.
3. **Launch from terminal to reveal runtime errors**:
   ```bash
   beamdrop
   ```
   Running `beamdrop` from a terminal prints any GTK, WebKitGTK, or runtime diagnostics directly to stderr.
4. **Wayland / NVIDIA graphics fallback** (enabled automatically by BeamDrop unless overridden):
   ```bash
   WEBKIT_DISABLE_DMABUF_RENDERER=1 beamdrop
   ```
5. **System tray icon on GNOME Wayland**:
   ```bash
   sudo apt install libayatana-appindicator3-1 gnome-shell-extension-appindicator
   ```

---

## 2. Windows 10 & Windows 11 (`.exe`)

### Package Identity Summary
- **NSIS Setup Installer**: `BeamDrop_<version>_x64-setup.exe` (e.g., `BeamDrop_1.0.0_x64-setup.exe`)
- Includes welcome wizard, license review, custom installation directory selection, Start Menu shortcut, and interactive uninstaller.

### Install
1. Download `BeamDrop_1.0.0_x64-setup.exe`.
2. Double-click to run.
   - *Note on Unsigned Builds*: If the release was built without an Authenticode certificate, Windows SmartScreen may show *"Windows protected your PC"*. Click **More info** -> **Run anyway** only after verifying the SHA-256 checksum.
3. Choose installation directory and Desktop/Start Menu shortcut options.
4. Launch **BeamDrop** from the Start Menu and allow Windows Defender Firewall access on **Private networks** when prompted (`TCP 53317`, `UDP 5353`).

### Uninstall (Windows)
1. Open **Settings -> Apps -> Installed apps -> BeamDrop -> Uninstall** (or run the Start Menu uninstaller).
2. The NSIS uninstaller removes application binaries and shortcuts while **leaving received files in your Downloads folder untouched**.
3. An explicit confirmation prompt asks whether you also want to delete `%LOCALAPPDATA%\BeamDrop` (preferences, device keys, and transfer history database).

---

## 3. Firewall Configuration (LAN Discovery & Transfers)

```bash
# UFW (Ubuntu/Debian)
sudo ufw allow 53317/tcp
sudo ufw allow 5353/udp
```

Ensure all devices (Linux, Windows, Android) are on the **same Wi-Fi / LAN subnet** without AP client isolation.
