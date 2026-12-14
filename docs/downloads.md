# Downloads

Download official BeamDrop installers built directly by GitHub Actions (`.github/workflows/release.yml`) for **Linux (`.deb`)** and **Windows (`.exe`)**.

<div class="bd-grid-2" style="margin: 1.5rem 0;">
  <div class="bd-card">
    <div style="margin-bottom: 0.75rem;">
      <span class="bd-badge bd-badge-ok">Linux · amd64 (.deb)</span>
    </div>
    <h3>Ubuntu / Debian Package</h3>
    <p>Installs the native binary to <code>/usr/bin/beamdrop</code>, creates <code>BeamDrop.desktop</code>, and configures hicolor application icons.</p>
    <ul>
      <li><strong>Artifact</strong>: <code>BeamDrop_1.0.0_amd64.deb</code></li>
      <li><strong>Debian Package</strong>: <code>beam-drop</code></li>
      <li><strong>Requirements</strong>: <code>libwebkit2gtk-4.1-0</code>, <code>libgtk-3-0</code>, <code>libayatana-appindicator3-1</code></li>
    </ul>
    <p style="margin-top: 1rem; margin-bottom: 0;">
      <a href="https://github.com/adityaudai1234-blip/Local-Send-Desktop/releases/latest">Download Latest .deb →</a>
    </p>
  </div>

  <div class="bd-card">
    <div style="margin-bottom: 0.75rem;">
      <span class="bd-badge bd-badge-info">Windows · x64 (.exe)</span>
    </div>
    <h3>Windows NSIS Installer</h3>
    <p>64-bit desktop installer for Windows 10 and Windows 11 with Start Menu shortcuts, Credential Manager integration, and WebView2 runtime support.</p>
    <ul>
      <li><strong>Artifact</strong>: <code>BeamDrop_1.0.0_x64-setup.exe</code></li>
      <li><strong>Architecture</strong>: <code>x86_64-pc-windows-msvc</code></li>
      <li><strong>Requirements</strong>: Windows 10/11 (64-bit) + WebView2</li>
    </ul>
    <p style="margin-top: 1rem; margin-bottom: 0;">
      <a href="https://github.com/adityaudai1234-blip/Local-Send-Desktop/releases/latest">Download Latest .exe →</a>
    </p>
  </div>
</div>

::: info Supported Release Targets
Automated release workflows publish **Linux `.deb` (`amd64`)** and **Windows NSIS `.exe` (`x64`)** installers alongside SHA-256 checksum manifests (`SHA256SUMS-linux-amd64.txt` and `SHA256SUMS-windows-x64.txt`). Prebuilt macOS binaries are not distributed in releases.
:::

## Quick Links

- **Latest GitHub Release**: [Releases — `adityaudai1234-blip/Local-Send-Desktop`](https://github.com/adityaudai1234-blip/Local-Send-Desktop/releases/latest)
- **All Releases & Checksums**: [All Tags & Releases](https://github.com/adityaudai1234-blip/Local-Send-Desktop/releases)
- **Source Code (MIT)**: [GitHub Repository](https://github.com/adityaudai1234-blip/Local-Send-Desktop)
- **Bug Reports & Feature Requests**: [Issue Tracker](https://github.com/adityaudai1234-blip/Local-Send-Desktop/issues)

## Verifying Installer Checksums

Each automated release publishes SHA-256 checksum files (`SHA256SUMS-linux-amd64.txt` and `SHA256SUMS-windows-x64.txt`) so you can verify download integrity before installing.

### Linux (`.deb`)

```bash
sha256sum -c SHA256SUMS-linux-amd64.txt
```

Then install with `apt` so runtime dependencies resolve automatically:

```bash
sudo apt update
sudo apt install ./BeamDrop_1.0.0_amd64.deb
beamdrop
```

### Windows (`.exe`)

```powershell
Get-FileHash .\BeamDrop_1.0.0_x64-setup.exe -Algorithm SHA256
Get-Content .\SHA256SUMS-windows-x64.txt
```

Confirm the lowercase SHA-256 digest matches before launching `BeamDrop_1.0.0_x64-setup.exe`.

For full installation, firewall, and uninstallation steps, see [Installation & Uninstall](/getting-started/installation).
