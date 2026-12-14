# Updating BeamDrop

BeamDrop supports manual installer upgrades from GitHub Releases as well as a built-in signed update checker inside **Settings → About**.

---

## Option 1: Manual Upgrade from GitHub Releases (Standard)

Because no public update server URL is preconfigured by default, downloading the latest release directly from GitHub is the standard upgrade path:

1. Check your current version inside **Settings → About** (or run `dpkg -s beam-drop | grep Version` on Debian/Ubuntu).
2. Visit the **[BeamDrop Releases page](https://github.com/adityaudai1234-blip/Local-Send-Desktop/releases/latest)**.
3. Download the newer installer and its corresponding `SHA256SUMS` file.
4. Verify the SHA-256 checksum:
   ```bash
   # Linux
   sha256sum -c SHA256SUMS-linux-amd64.txt
   ```
   ```powershell
   # Windows PowerShell
   Get-FileHash .\BeamDrop_<version>_x64-setup.exe -Algorithm SHA256
   ```
5. Install the new version directly over the previous release:
   - **Ubuntu / Debian**:
     ```bash
     sudo apt install ./BeamDrop_<version>_amd64.deb
     ```
   - **Windows**: Run `BeamDrop_<version>_x64-setup.exe` and complete the setup wizard.

### Data Preservation During Upgrades

Upgrading does **not** erase your local user data:
- **Trusted devices & pinned Ed25519 keys** (`beamdrop_data.sqlite`) are preserved and schema migrations run idempotently.
- **Transfer history** (`beamdrop_transfers.sqlite`) is backed up automatically via `create_migration_backup` prior to forward schema migrations.
- **OS Keyring identity** remains intact so existing trusted peers continue recognizing your device without re-pairing.
- **Received files** inside your configured download directory remain untouched.

---

## Option 2: Signed Auto-Update Client (`Settings → About`)

BeamDrop ships with an internal update checker (`src-tauri/src/updater/mod.rs`) designed for self-hosted or organization-managed release feeds:

- **Release Channels**: Choose `Stable (Default)`, `Beta (Early Testing)`, or `Development (Unstable)`.
- **HTTPS-Only Enforcement**: Plain `http://` update endpoints are rejected automatically.
- **Downgrade & Signature Verification**: The updater validates semantic versions against downgrade attempts and verifies Ed25519 update signatures before accepting an update manifest (`latest.json`).
- **Default State**: By default, `customEndpoint` is blank (`No remote update feed configured`), so BeamDrop never phones home to external servers unless you explicitly configure an HTTPS endpoint in **Settings → About → Software Updates**.

See the [Developer Guide](/developer-guide/setup) and repository `docs/DEVELOPER_GUIDE.md` if you want to host your own signed `latest.json` feed.
