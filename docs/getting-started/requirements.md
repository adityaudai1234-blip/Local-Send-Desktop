# System Requirements

BeamDrop runs natively as a lightweight desktop application powered by **Tauri 2** and **Rust**. Review the supported operating systems, runtime libraries, and network requirements below before installing.

---

## Supported Operating Systems (Official Releases)

| Operating System | Architecture | Installer Package | Minimum Version |
| :--- | :--- | :--- | :--- |
| **Ubuntu / Debian / Pop!_OS / Linux Mint** | `amd64` (`x86_64`) | `BeamDrop_1.0.0_amd64.deb` | Ubuntu `22.04 LTS`+ / Debian `12 (Bookworm)`+ |
| **Windows** | `x64` (`x86_64`) | `BeamDrop_1.0.0_x64-setup.exe` | Windows `10` / Windows `11` |

::: info Note on Other Platforms
- **macOS**: `src-tauri/tauri.conf.json` contains macOS bundle definitions, but pre-built macOS `.dmg` releases are **not** currently distributed by CI.
- **Android**: BeamDrop's protocol specifications (`PAIRING_SPEC.md`, `TRANSFER_PROTOCOL_SPEC.md`) are designed for Android client interoperability on the same LAN.
:::

---

## Linux Runtime Dependencies

When installing via `sudo apt install ./BeamDrop_1.0.0_amd64.deb`, `apt` automatically resolves and installs the runtime libraries declared in the `.deb` package metadata:

| Package | Role |
| :--- | :--- |
| `libwebkit2gtk-4.1-0` | Tauri 2 WebView rendering engine (`WebKitGTK 4.1`) |
| `libgtk-3-0` | Native GTK 3 windowing and file dialogs |
| `libayatana-appindicator3-1` | System tray icon and quick actions menu |
| `librsvg2-2` | Scalable vector icon rendering |
| `xdg-utils` | Opening received files and revealing destination folders |

### Desktop Environment Notes (Linux)
- **GNOME Wayland Tray Icon**: To display system tray icons on Ubuntu GNOME Wayland, ensure the AppIndicator extension is installed (`gnome-shell-extension-appindicator`).
- **OS Keyring (`libsecret`)**: For persistent Ed25519 private key custody across restarts, BeamDrop uses the Linux Secret Service API (`keyring` crate) via GNOME Keyring or KWallet. If unavailable, BeamDrop automatically switches to memory-only ephemeral keys rather than writing plaintext private keys to disk.

---

## Windows Runtime Requirements

- **Microsoft Edge WebView2 Runtime**: Pre-installed on Windows 11 and modern Windows 10 systems; the Tauri NSIS installer bootstraps WebView2 automatically if absent.
- **Windows Credential Manager**: Built-in OS secret store used by BeamDrop to protect your Ed25519 identity key seed.
- **Per-User Installation**: The NSIS installer (`installMode: "currentUser"`) installs without requiring system-wide admin privileges when selecting a user-writable directory.

---

## Network & Firewall Requirements

Both sending and receiving devices must meet these network conditions:

1. **Same Local Network / Subnet**: Devices must be connected to the same Wi-Fi SSID/VLAN or wired Ethernet LAN.
2. **No AP / Client Isolation**: Router "Guest Wi-Fi" or "AP Isolation" blocks peer-to-peer sockets and UDP multicast.
3. **Required Local Ports**:
   - **UDP `5353`**: Multicast DNS (`mDNS`) discovery (`_beamdrop._tcp.local.`).
   - **TCP `53317`**: Direct encrypted peer sessions and file/folder chunk streaming (configurable in **Settings → Network**).

---

## Disk & Storage Locations

| Platform | Received Files (Default) | App Databases & Logs |
| :--- | :--- | :--- |
| **Linux** | `~/Downloads/BeamDrop` | `$XDG_DATA_HOME/beamdrop` (`~/.local/share/beamdrop`) |
| **Windows** | `%USERPROFILE%\Downloads\BeamDrop` | `%LOCALAPPDATA%\BeamDrop` |

Ensure sufficient free disk space exists on the target volume for incoming transfers; `FileReceiver` and `io_optimizer` check available disk bytes prior to staging `.part` files.
