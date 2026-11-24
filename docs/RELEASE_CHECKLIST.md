# BeamDrop Production Release Checklist

Complete every verification item prior to promoting a draft GitHub Release from staging to Stable.

## Before Release

- [x] Critical bugs fixed (session key derivation fail-closed, exact file size verification, SQL parameterization, atomic history persistence).
- [x] High-priority bugs fixed (directory error propagation, tilde path expansion, SQLite WAL & corruption recovery, strict CSP).
- [x] Frontend automated tests passed (`npm run lint`, `npm test` 19/19 Vitest, Phase 8 helpers 4/4, `npm run build`).
- [x] Dependency audit completed (`bun audit`: 0 vulnerabilities).
- [x] Version synchronized across `version.json`, `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, and `src/data/releaseInfo.ts`.
- [x] Release notes finalized (`RELEASE_NOTES` for `1.0.0`) and `LICENSE` added.
- [x] Full icon set generated (`32x32`–`512x512` PNGs, `tray-icon.png`, multi-res `icon.ico`, Apple `icon.icns`, SVG logo).
- [ ] Rust `cargo test --all-targets` & `cargo clippy -- -D warnings` executed on CI / native build machine.
- [ ] Code signing secrets & `TAURI_SIGNING_PRIVATE_KEY` configured in CI repository secrets (required for signed releases & live auto-updates).
- [ ] Hosted HTTPS update feed (`latest.json`) tested end-to-end against a newer tagged version.
- [ ] Physical LAN Android <-> Desktop protocol compatibility verified on live hardware (`docs/REAL_WORLD_TEST_CHECKLIST.md`).

## Windows (`x86_64`)

- [ ] Build `BeamDrop_<version>_x64-setup.exe` (NSIS) & `.msi` on clean Windows runner.
- [ ] NSIS installer wizard, custom path, Desktop/Start Menu shortcuts tested on clean Windows 10/11 VM.
- [ ] Application launches, mDNS discovers peers, and Windows Defender Firewall prompt handled cleanly.
- [ ] File & multi-GB folder transfers complete with SHA-256 verification.
- [ ] Native toast notifications & system tray quick actions work.
- [ ] Clean uninstall removes app binaries/shortcuts while preserving Downloads and prompting on `%LOCALAPPDATA%\BeamDrop`.

## Linux (`x86_64`)

- [ ] Build `.AppImage`, `.deb`, and `.rpm` + `SHA256SUMS` on Ubuntu 22.04 LTS.
- [ ] `.AppImage` launches directly with execute permission on Ubuntu/Fedora.
- [ ] `.deb` installs via `apt` and creates desktop menu entry cleanly.
- [ ] `.rpm` installs via `dnf` cleanly.
- [ ] Desktop notifications, file dialogs, and AppIndicator tray icon verified.
- [ ] Clean package removal preserves `~/.local/share/beamdrop` or received Downloads cleanly.

## macOS (`aarch64` Apple Silicon & `x86_64` Intel)

- [ ] Build `BeamDrop.app` and `.dmg` for Apple Silicon & Intel targets.
- [ ] Verify Hardened Runtime entitlements (`network.client`, `network.server`, `files.*`, optional `camera`) and `Info.plist` Bonjour service usage strings.
- [ ] Verify DMG drag-and-drop install to `/Applications` and clean launch.
- [ ] Verify Local Network permission prompt, mDNS peer discovery, and tray menu bar behavior.
- [ ] If Developer ID credentials are configured: verify `codesign --verify --deep --strict` and `spctl -a -t exec -vv`.
