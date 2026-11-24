# BeamDrop Installation & Package Verification Guide

This guide covers installing, verifying, configuring local firewalls for, and cleanly uninstalling **BeamDrop** (`com.beamdrop.app`) on **Windows**, **Linux**, and **macOS**.

---

## Before Installing: Verifying Package Integrity

Always verify downloaded installers against the published `SHA256SUMS` checksum file before running them:

```bash
# Linux / macOS
sha256sum -c SHA256SUMS-*.txt
# or on macOS
shasum -a 256 -c SHA256SUMS-*.txt
```

```powershell
# Windows PowerShell
Get-FileHash .\BeamDrop_1.0.0_x64-setup.exe -Algorithm SHA256
```

---

## 1. Windows 10 & Windows 11

### Available Packages
- **NSIS Setup Installer (`BeamDrop_<version>_x64-setup.exe`)**: Recommended. Includes welcome wizard, license review, custom installation directory selection, Start Menu/Desktop shortcuts, and interactive uninstaller.
- **MSI Package (`BeamDrop_<version>_x64_en-US.msi`)**: Suitable for Windows Installer (`msiexec`) enterprise or scripted deployments.

### Installation Steps
1. Download the `.exe` or `.msi` installer for `x64`.
2. Double-click to run.
   - *Note on Unsigned Builds*: If the release was built without an Authenticode certificate, Windows SmartScreen may show *"Windows protected your PC"*. Click **More info** -> **Run anyway** only after verifying the SHA-256 checksum.
3. Choose installation directory and Desktop/Start Menu shortcut options.
4. Launch **BeamDrop** from the Start Menu and allow Windows Defender Firewall access on **Private networks** when prompted (`TCP 53317`, `UDP 5353`).

### Clean Uninstallation (Windows)
1. Open **Settings -> Apps -> Installed apps -> BeamDrop -> Uninstall** (or run the Start Menu uninstaller).
2. The NSIS uninstaller removes application binaries and shortcuts while **leaving received files in your Downloads folder untouched**.
3. An explicit confirmation prompt asks whether you also want to delete `%LOCALAPPDATA%\BeamDrop` (preferences, device keys, and transfer history database).

---

## 2. Linux

### Available Packages
- **AppImage (`BeamDrop_<version>_amd64.AppImage`)** — Portable, single-file executable.
- **Debian / Ubuntu (`beamdrop_<version>_amd64.deb`)** — Native APT package.
- **Fedora / RHEL / openSUSE (`beamdrop-<version>-1.x86_64.rpm`)** — Native RPM package.

### Runtime Dependencies
Ensure GTK, WebKitGTK 4.1, and AppIndicator libraries are present:
- **Debian / Ubuntu**: `libwebkit2gtk-4.1-0`, `libgtk-3-0`, `libayatana-appindicator3-1`, `librsvg2-2`
- **Fedora**: `webkit2gtk4.1`, `gtk3`, `libayatana-appindicator-gtk3`, `librsvg2`

### Installation Steps

#### AppImage
```bash
chmod +x BeamDrop_1.0.0_amd64.AppImage
./BeamDrop_1.0.0_amd64.AppImage
```
Optional desktop shortcut integration: copy `src-tauri/linux/beamdrop.desktop` to `~/.local/share/applications/` and point `Exec=` to your AppImage path.

#### DEB (Ubuntu / Debian)
```bash
sudo apt install ./beamdrop_1.0.0_amd64.deb
```

#### RPM (Fedora / RHEL)
```bash
sudo dnf install ./beamdrop-1.0.0-1.x86_64.rpm
```

### Firewall Configuration (UFW / firewalld)
```bash
# UFW (Ubuntu/Debian)
sudo ufw allow 53317/tcp
sudo ufw allow 5353/udp

# firewalld (Fedora)
sudo firewall-cmd --permanent --add-port=53317/tcp
sudo firewall-cmd --permanent --add-service=mdns
sudo firewall-cmd --reload
```

### Clean Uninstallation & Linux Limitations
- **DEB**: `sudo apt remove beamdrop`
- **RPM**: `sudo dnf remove beamdrop`
- **AppImage**: Delete the `.AppImage` file.
- User configuration and databases stay safely in `~/.local/share/beamdrop` (`$XDG_DATA_HOME/beamdrop`). Received files in `~/Downloads/BeamDrop` are never deleted automatically.
- **Known Linux Limitations**: Wayland compositors without an AppIndicator extension (default GNOME without extensions) may not display the system tray icon; window controls and Settings tray toggle continue operating normally.

---

## 3. macOS (12.0 Monterey and Newer)

### Available Packages
- **Universal / Architecture DMG (`BeamDrop_<version>_aarch64.dmg` for Apple Silicon M1/M2/M3/M4, `BeamDrop_<version>_x64.dmg` for Intel)**
- **Application Bundle (`BeamDrop.app`)**

### Installation Steps
1. Open the `.dmg` disk image.
2. Drag **BeamDrop** into the **Applications** folder.
3. Eject the disk image and open **BeamDrop** from Applications or Spotlight.
   - *Note on Unsigned Builds*: If the build is not Apple Developer signed and notarized, macOS Gatekeeper may block initial launch. Right-click `BeamDrop.app` -> **Open** (or allow via **System Settings -> Privacy & Security -> Open Anyway**).
4. Grant **Local Network** access when macOS prompts so mDNS (`_beamdrop._tcp`, `_localsend._tcp`) and peer sockets work. Grant **Camera** access only if you choose to scan QR pairing codes via webcam.

### Clean Uninstallation (macOS)
1. Quit **BeamDrop** cleanly from the menu bar tray (`Quit BeamDrop`).
2. Move `/Applications/BeamDrop.app` to Trash.
3. Received files in `~/Downloads/BeamDrop` remain untouched. Optionally remove `~/Library/Application Support/com.beamdrop.app` if you wish to clear history and keys.
