# BeamDrop Real-World Manual Verification Checklist

Use this checklist on physical workstations and mobile hardware prior to tagging a release candidate. Items below require native OS desktop shells, real local area networks, and physical Android hardware that cannot be exercised inside headless containers.

---

## 1. Cross-Platform Build & Packaging
- [ ] **macOS (Apple Silicon / Intel)**: `npm run tauri build` generates valid `.app` and `.dmg`; opens without crashing when launched from `/Applications` (verifies writable OS data directory resolution).
- [ ] **Windows 11 (x86_64)**: `npm run tauri build` generates `.msi` / NSIS installer; installs cleanly to `Program Files`; SQLite stores write cleanly to `%LOCALAPPDATA%\BeamDrop`.
- [ ] **Linux (Ubuntu/Debian/Fedora)**: `.AppImage` / `.deb` launches cleanly; stores write cleanly to `$XDG_DATA_HOME/beamdrop` (`~/.local/share/beamdrop`); system tray renders on GNOME/KDE via AppIndicator.

## 2. Device Discovery & Mutual Authentication
- [ ] **Desktop <-> Desktop mDNS Discovery**: Both peers appear within 3 seconds on the same Wi-Fi/Ethernet subnet.
- [ ] **Desktop <-> Android mDNS Discovery**: Android app discovers desktop and vice versa without firewall silent drops on UDP 5353 / TCP 53317.
- [ ] **Privacy Mode**: Enabling "Hide Device Name" masks personal hostname on discovery cards.
- [ ] **QR Pairing & Replay Protection**: Scanning the QR establishes trusted status; re-submitting the same session ID from another peer fails with replay rejection.
- [ ] **Key Change / Revocation**: Rotating or replacing a peer key triggers identity-change warning and blocks silent transfers until re-verified; revoking immediately terminates active connections.

## 3. Large File & Folder Transfers (Hardware Validation)
- [ ] **Single Large File (1 GB – 10 GB)**: Monitor Activity Monitor / Task Manager / `htop`; RAM remains bounded (<150 MB delta) via buffered streaming and pooled chunk buffers.
- [ ] **Zero-Byte & Edge-Case Filenames**: Empty `0 B` files, Unicode characters (`résumé 日本語 [final].pdf`), spaces, and nested 6-level folders transfer with exact hierarchy and SHA-256 verification.
- [ ] **Truncated / Corrupted Stream Simulation**: Disconnecting the sender mid-stream refuses finalization, cleans orphaned `.part` files, and marks session Interrupted/Failed.
- [ ] **Recovery & Resume**: Clicking Recover validates `.part` bounds + peer trust and resumes or restarts cleanly.
- [ ] **Non-Destructive History Clear**: Deleting entries from History tab leaves received files intact inside `Downloads/BeamDrop`.

## 4. Network & System Integration Interoperability
- [ ] **Wi-Fi Drop Mid-Transfer**: Turn Wi-Fi off for 10s, restore connectivity, confirm automatic backoff reconnect or clean retry prompt without freezing the React UI.
- [ ] **Desktop Notifications & Reveal in Folder**: Completing an incoming transfer fires a native OS notification; clicking "Reveal in Folder" opens Finder / Explorer / Nautilus with the file selected.
- [ ] **System Tray Background Continuity**: Closing main window hides to tray while active transfer finishes in the background.
- [ ] **Sanitized Diagnostics Export**: Settings -> Diagnostics exports JSON without exposing private keys, session secrets, or tokens.
