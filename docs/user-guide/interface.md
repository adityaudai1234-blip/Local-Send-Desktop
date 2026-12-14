# Interface Overview

BeamDrop uses a clean, desktop-first React + TypeScript interface organized around a collapsible primary sidebar, a top context header, slide-over drawers/modals for pairing and incoming requests, and a native system tray menu.

<ScreenshotPlaceholder
  title="Main BeamDrop Workspace (Placeholder)"
  routeLabel="Tab: Dashboard"
  filename="dashboard.png"
  dimensions="1280 × 800"
  caption="Add a real screenshot of the desktop window showing the collapsible sidebar, header actions, and Dashboard view."
  :highlights="[
    'Collapsible sidebar with 8 main navigation tabs and live mDNS runtime summary',
    'Drag-and-drop dropzone, Network Communications Service card, and active queue preview'
  ]"
/>

## Primary Navigation Tabs

The sidebar (`Sidebar.tsx`) exposes eight top-level workspaces plus a breadcrumb drill-down view:

| View | Purpose | Keyboard Shortcut |
| :--- | :--- | :--- |
| **Dashboard** | Local device card, drag-and-drop staging zone, network service summary, and active transfer snapshot | — |
| **Nearby Devices** | Live mDNS device grid/list with platform tabs, trust/connection filters, and drag-to-send device cards | `Ctrl/Cmd + D` |
| **Trusted Devices** | Ed25519 pinned peers, verification badges (`Verified` / `Key Changed`), key certificates, and instant revocation | — |
| **Transfers** | Active, queued, paused, completed, and failed transfers; priority selectors; queue overview; real-time throughput graph | `Ctrl/Cmd + T` |
| **History** | Searchable SQLite transfer history with date/peer/file-type filters, detail inspection, and CSV/JSON export | `Ctrl/Cmd + H` |
| **Analytics** | Local-only transfer volume charts, sent/received ratio, peak & average LAN speeds, and top peers | — |
| **Security & Audit** | Active E2EE sessions, Ed25519 key custody status, key rotation, on-device security self-test, and redacted audit log | — |
| **Settings** | Nine configuration categories covering network, transfers, performance, notifications, privacy, appearance, logs, and updates | `Ctrl/Cmd + ,` |
| **Device Details** | Breadcrumb sub-view opened from any device card to inspect protocol identity, RTT latency, fingerprint, and actions | — |

At the bottom of the expanded sidebar, BeamDrop displays live **mDNS Network** status (`Active` / `Paused`), **Runtime** (`Tauri 2 Rust` in native builds or `Web Bridge` in browser preview), background queue status, current version (`v1.0.0`), and a quick theme switcher (`Dark` → `Light` → `System`).

## Header Bar & Quick Modals

From the top header bar across views, you can:

- Open **Add Device** to manually reach or probe a peer IP/port when mDNS is unavailable.
- Open the **Notification Center Drawer** to review categorized transfer, device connection, or security notices.
- Inspect breadcrumbs (`Nearby Devices / <Device Name>`) when viewing **Device Details**.

## System Tray Integration

When tray integration is enabled in **Settings -> Appearance / System Integration**, BeamDrop runs a native menu tray (`system_tray/mod.rs`) supporting:

- **Show / Hide Window** — restore from or minimize into the tray while keeping mDNS and TCP transfers running.
- **Quick Actions (`tray_action`)** — **Send Files**, **Send Folder**, **Pause All**, **Resume All**, **Preferences**, and **About**.
- **Safe Quit / Minimize Dialog (`Ctrl/Cmd + Q`)** — warns if transfers are still active and offers **Minimize to Tray** or **Hide Window** rather than silently dropping transfers.

## Keyboard Shortcuts

Press `?` anywhere outside text inputs to open the in-app **Keyboard Shortcuts** modal (`KeyboardShortcutsModal.tsx`):

| Shortcut | Action |
| :--- | :--- |
| `Ctrl/Cmd + O` | Open file picker to stage files for transfer |
| `Ctrl/Cmd + Shift + O` | Open folder picker to stage an entire directory |
| `Ctrl/Cmd + D` | Switch to **Nearby Devices** |
| `Ctrl/Cmd + T` | Switch to **Transfers** |
| `Ctrl/Cmd + H` | Switch to **History** |
| `Ctrl/Cmd + ,` | Open **Settings** |
| `Ctrl/Cmd + F` | Focus the search bar on the current page |
| `Escape` | Close the topmost modal, drawer, or device details view |
| `?` | Toggle Keyboard Shortcuts help |
| `Ctrl/Cmd + Q` | Open Minimize to Tray / Window visibility dialog |

::: tip Accessibility Options
In **Settings -> Appearance** (or **General** accessibility controls), you can toggle keyboard shortcut badge hints (`keyboardHints`) and polite screen-reader live-region announcements (`screenReaderAnnouncements`).
:::
