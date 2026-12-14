# Installation & Uninstallation

Pre-built installers for **Ubuntu/Debian Linux** (`.deb`) and **Windows** (`.exe`) are published on the GitHub Releases page.

👉 **[Download the Latest Release on GitHub](https://github.com/adityaudai1234-blip/Local-Send-Desktop/releases/latest)**

---

## Verify Checksums Before Installing

Each CI release build generates SHA-256 checksum manifests (`SHA256SUMS-linux-amd64.txt` and `SHA256SUMS-windows-x64.txt`). Verify your download before executing it:

::: code-group

```bash [Linux (bash)]
sha256sum -c SHA256SUMS-linux-amd64.txt
```

```powershell [Windows (PowerShell)]
Get-FileHash .\BeamDrop_1.0.0_x64-setup.exe -Algorithm SHA256
```

:::

---

## Ubuntu / Debian Linux (`.deb`)

### Package Identity Details

- **Installer File**: `BeamDrop_1.0.0_amd64.deb` (varies by version)
- **Debian Package Name (`apt` / `dpkg`)**: `beam-drop`
- **Installed Executable**: `/usr/bin/beamdrop` (command: `beamdrop`)
- **Desktop Entry**: `/usr/share/applications/BeamDrop.desktop`

::: warning Package Name vs. Command Name
The Debian package name managed by `apt` and `dpkg` is **`beam-drop`**, while the terminal executable name is **`beamdrop`** (without a hyphen).
:::

### Install via `apt`

Run the following in the directory containing the downloaded `.deb` file:

```bash
sudo apt update
sudo apt install ./BeamDrop_1.0.0_amd64.deb
```

Using `apt install ./` (instead of raw `dpkg -i`) ensures `libwebkit2gtk-4.1-0`, `libgtk-3-0`, `libayatana-appindicator3-1`, `librsvg2-2`, and `xdg-utils` are automatically installed.

::: tip Harmless `_apt` Sandboxing Notice
When installing a local `.deb` file from your Downloads folder, `apt` may print:
`Notice: Download is performed unsandboxed as root as file couldn't be accessed by user '_apt'.`
This is normal APT behavior for local file paths and does not indicate an error.
:::

### Verify & Launch (Linux)

```bash
# Confirm the binary and package contents
command -v beamdrop
dpkg -L beam-drop

# Launch as your normal desktop user (never run with sudo)
beamdrop
```

You can also launch **BeamDrop** directly from your Ubuntu/GNOME application launcher.

---

## Windows 10 & 11 (`.exe`)

### Installer Details

- **NSIS Setup Executable**: `BeamDrop_1.0.0_x64-setup.exe`
- Includes language selector, welcome screen, license agreement, installation directory selection, Start Menu / Desktop shortcuts, and Windows Apps integration.

### Install Steps (Windows)

1. Download `BeamDrop_1.0.0_x64-setup.exe` from [GitHub Releases](https://github.com/adityaudai1234-blip/Local-Send-Desktop/releases/latest) and verify its SHA-256 hash.
2. Double-click the installer to start the NSIS setup wizard.
   - **Unsigned Build Notice**: If a release was built without an Authenticode code-signing certificate, Windows Defender SmartScreen may show *"Windows protected your PC"*. Only after verifying the SHA-256 checksum from GitHub Releases, click **More info → Run anyway**.
3. Choose your preferred install folder and shortcut options, then finish installation.
4. Launch **BeamDrop** from the Start Menu. When Windows Defender Firewall prompts on first run, allow access on **Private networks** so UDP `5353` and TCP `53317` can operate on your local Wi-Fi/LAN.

---

## Uninstallation

### Uninstall on Linux (Ubuntu / Debian)

```bash
sudo apt remove beam-drop
```

- Removing `beam-drop` deletes `/usr/bin/beamdrop`, `/usr/share/applications/BeamDrop.desktop`, and application icons.
- Your received files in `~/Downloads/BeamDrop` and local databases/logs in `~/.local/share/beamdrop` (`$XDG_DATA_HOME/beamdrop`) are preserved. To delete app data manually as well:
  ```bash
  rm -rf ~/.local/share/beamdrop
  ```

### Uninstall on Windows

1. Open **Settings → Apps → Installed apps → BeamDrop → Uninstall** (or launch the uninstaller from the Start Menu).
2. The NSIS uninstaller (`src-tauri/windows/hooks.nsh`) removes installed executables and shortcuts while **leaving received files in your Downloads folder untouched**.
3. During uninstall, an explicit prompt asks whether you also wish to remove `%LOCALAPPDATA%\BeamDrop` (containing local SQLite databases, preferences, and logs).
