---
layout: home

hero:
  name: BeamDrop
  text: Fast. Private. Local.
  tagline: Secure peer-to-peer file and folder sharing directly over your local network — zero cloud uploads, zero external relays.
  image:
    src: /beamdrop-icon.svg
    alt: BeamDrop Application Icon
  actions:
    - theme: brand
      text: Get Started
      link: /getting-started/installation
    - theme: alt
      text: Read Documentation
      link: /overview/introduction
    - theme: alt
      text: View on GitHub
      link: https://github.com/adityaudai1234-blip/Local-Send-Desktop

features:
  - icon: 📡
    title: Automatic LAN Discovery
    details: Discovers nearby BeamDrop peers automatically over mDNS (UDP 5353) with manual IP/port connection fallback when multicast is restricted.
  - icon: 🔐
    title: Authenticated E2E Encryption
    details: Ed25519 identity keys stored in your OS keyring, ephemeral X25519 ECDH + HKDF-SHA256 session keys, and ChaCha20-Poly1305 / AES-256-GCM AEAD transport.
  - icon: 📁
    title: Streaming Files & Folders
    details: Transfers single files, multi-file batches, and deeply nested folder trees with adaptive chunking (64 KB – 4 MB) and SHA-256 verification.
  - icon: 📱
    title: QR & 6-Digit SAS Pairing
    details: Ephemeral 300-second QR sessions with webcam scanning (jsQR), manual JSON entry, and mutual 6-digit Short Authentication String confirmation.
  - icon: 🛡️
    title: Filesystem Sandbox & .part Recovery
    details: Rejects path traversal, Windows reserved names, and symlink escapes; writes atomically to .part staging files before promotion.
  - icon: 🗄️
    title: Local SQLite History & Monitoring
    details: WAL-mode SQLite persistence for transfer history, analytics, trusted peers, and redacted audit logs with CSV/JSON export.
---

<div class="bd-home-section">
  <div class="bd-section-header">
    <h2>How BeamDrop Works</h2>
    <p>Every transfer follows a local-only, four-stage pipeline from mDNS discovery to SHA-256 verified disk promotion.</p>
  </div>
  <div class="bd-diagram-frame">
    <img src="/diagrams/beamdrop-how-it-works-live.svg" alt="How BeamDrop Works — End-to-End 4-Stage Pipeline" />
  </div>
</div>

<div class="bd-home-section">
  <div class="bd-section-header">
    <h2>Supported Platforms & Distribution</h2>
    <p>Automated GitHub Actions workflows build verified installers for Ubuntu/Debian Linux and Windows x64.</p>
  </div>
  <div class="bd-grid-3">
    <div class="bd-card">
      <h3>Ubuntu & Debian Linux</h3>
      <p>Packaged as <code>BeamDrop_1.0.0_amd64.deb</code> (Debian package <code>beam-drop</code>, binary <code>/usr/bin/beamdrop</code>) with desktop launcher entry and system tray support.</p>
      <a href="./getting-started/installation#ubuntu--debian-linux-deb">Linux install guide →</a>
    </div>
    <div class="bd-card">
      <h3>Windows 10 & 11 (x64)</h3>
      <p>Distributed as an interactive NSIS installer (<code>BeamDrop_1.0.0_x64-setup.exe</code>) with Windows Credential Manager key storage and Defender Firewall support.</p>
      <a href="./getting-started/installation#windows-10--11-exe">Windows install guide →</a>
    </div>
    <div class="bd-card">
      <h3>Protocol Compatibility</h3>
      <p>Wire specs (<code>PAIRING_SPEC.md</code>, <code>TRANSFER_PROTOCOL_SPEC.md</code>) define Android client interoperability over TCP <code>53317</code> and UDP <code>5353</code>. Desktop releases currently target Linux and Windows.</p>
      <a href="./downloads">View release details →</a>
    </div>
  </div>
</div>

<div class="bd-home-section">
  <div class="bd-section-header">
    <h2>Security & Privacy by Design</h2>
    <p>BeamDrop never connects to cloud storage or external relays. No external third-party security audit is claimed; all protections below are verified directly in the repository source.</p>
  </div>
  <div class="bd-grid-2">
    <div class="bd-card">
      <h3>Zero Implicit Trust on LAN</h3>
      <p>mDNS announcements only advertise presence. Transfers require explicit QR/SAS pairing or user approval, and strict Ed25519 identity pinning blocks unexpected key changes.</p>
      <a href="./security/overview">Explore Security Architecture →</a>
    </div>
    <div class="bd-card">
      <h3>Keyring Custody & Log Redaction</h3>
      <p>Ed25519 signing seeds reside in OS secure storage (<code>libsecret</code> or Windows Credential Manager). Rotating diagnostics logs automatically redact keys, tokens, and PEM blocks.</p>
      <a href="./security/privacy">Read Privacy & Storage Policy →</a>
    </div>
  </div>
</div>

<div class="bd-home-section" style="margin-bottom: 3rem;">
  <div class="bd-section-header">
    <h2>Jump to Documentation</h2>
    <p>Everything you need to install, use, troubleshoot, or build BeamDrop from source.</p>
  </div>
  <div class="bd-grid-3">
    <div class="bd-card">
      <h3>First Launch & Pairing</h3>
      <p>Walk through the 5-step onboarding wizard, pair devices with QR codes, and verify 6-digit SAS codes.</p>
      <a href="./getting-started/first-launch">First Launch Guide →</a>
    </div>
    <div class="bd-card">
      <h3>Troubleshooting & Logs</h3>
      <p>Diagnose mDNS firewall blocks, Linux runtime startup issues, missing shared libraries, and transfer recovery.</p>
      <a href="./troubleshooting/">Troubleshooting Center →</a>
    </div>
    <div class="bd-card">
      <h3>Developer Guide</h3>
      <p>Inspect the Tauri 2 + Tokio async runtime architecture, SQLite schemas, Cargo commands, and test suites.</p>
      <a href="./developer-guide/architecture">Developer Architecture →</a>
    </div>
  </div>
</div>
