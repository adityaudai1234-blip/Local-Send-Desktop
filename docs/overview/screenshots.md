# Screenshots

This page defines BeamDrop's visual screenshot gallery. Because this documentation repository is built from source inside a headless environment without a live desktop display session, **no synthetic or mocked screenshots are presented as real application captures**.

Maintainers can drop verified desktop captures into `docs/public/screenshots/` and replace the placeholders below with standard Markdown images (e.g. `![BeamDrop Dashboard](/screenshots/dashboard.png)`).

---

## Dashboard & Device Overview

<ScreenshotPlaceholder
  title="Main Dashboard & Network Status Card"
  routeLabel="Tab: Dashboard"
  filename="dashboard.png"
  dimensions="1280 × 800 (Dark & Light)"
  caption="Shows Your Device card, Network Communications Service telemetry (Port 53317, Tx/Rx, uptime), Network Performance strip, Quick Pair CTA, Send Files dropzone, and Recent Activity."
  :highlights="[
    'Verify local device alias, IP binding, and Ed25519 posture indicators',
    'Confirm clean layout at 1120×740 default window size'
  ]"
/>

## Nearby Devices & Discovery

<ScreenshotPlaceholder
  title="Nearby Devices Grid / List View"
  routeLabel="Tab: Nearby Devices (Mod+D)"
  filename="devices.png"
  dimensions="1280 × 800"
  caption="Displays mDNS-discovered LAN peers with platform badges, trust status indicators, Grid/List switcher, platform filter tabs, and Add Device (Manual IP) button."
  :highlights="[
    'Show online peer cards and search/filter controls',
    'Include the Manual Add Device modal or device details breadcrumb view'
  ]"
/>

## QR-Code Pairing & SAS Verification

<ScreenshotPlaceholder
  title="QR Code Pairing & 6-Digit Visual Verification Modal"
  routeLabel="Tab: Trusted Devices → Show My QR / Scan QR"
  filename="pairing-qr.png"
  dimensions="1000 × 700"
  caption="Displays the ephemeral 300-second QR code payload, countdown timer, Ed25519 fingerprint, and incoming 6-digit Short Authentication String (SAS) confirmation dialog."
  :highlights="[
    'Redact or use non-sensitive test device names/IPs on a local test subnet',
    'Show the 6-digit visual verification code comparison'
  ]"
/>

## Active Transfers & Throughput Graph

<ScreenshotPlaceholder
  title="Transfers Queue, Priority Controls & Real-Time Speed Graph"
  routeLabel="Tab: Transfers (Mod+T)"
  filename="transfers.png"
  dimensions="1280 × 840"
  caption="Displays active, queued, paused, and completed file/folder transfers with per-item progress bars, speed/ETA telemetry, priority dropdowns, bulk action toolbar, and live ThroughputGraph."
  :highlights="[
    'Capture an active multi-file or folder transfer alongside live speed/chunk metrics',
    'Show Pause / Resume / Cancel and Priority controls'
  ]"
/>

## Transfer History & Analytics

<ScreenshotPlaceholder
  title="Persistent SQLite Transfer History"
  routeLabel="Tab: History (Mod+H)"
  filename="history.png"
  dimensions="1280 × 800"
  caption="Displays searchable SQLite transfer history with direction/status/date filters, file verification badges, Reveal in Folder actions, and CSV/JSON export controls."
  :highlights="[
    'Verify pagination, search bar, and SHA-256 verification status display'
  ]"
/>

## Security & Audit Center

<ScreenshotPlaceholder
  title="Security, Cryptography & Audit Center"
  routeLabel="Tab: Security & Audit"
  filename="security-audit.png"
  dimensions="1280 × 840"
  caption="Displays OS Keyring storage status, Ed25519 identity fingerprint & key version, active verified X25519/AEAD sessions, self-test runner, and searchable security audit log."
  :highlights="[
    'Show OS Keyring custody banner and passing security self-test report'
  ]"
/>

## Settings & Diagnostics

<ScreenshotPlaceholder
  title="Application Preferences & Sanitized Diagnostics Console"
  routeLabel="Tab: Settings (Mod+,) → Diagnostics / About"
  filename="settings-diagnostics.png"
  dimensions="1280 × 840"
  caption="Displays the 9-category Preferences interface (General, Network, Transfers, Performance, Notifications, Security & Privacy, Appearance, Diagnostics, About) with live redacted logs."
  :highlights="[
    'Show Log Level selector, severity filters, and Export JSON controls'
  ]"
/>
