# Device Discovery

BeamDrop discovers compatible peers on your local Wi-Fi or Ethernet subnet automatically without requiring any internet server or manual IP configuration.

## How mDNS Discovery Works

- **Service Type**: `_beamdrop._tcp.local.` over multicast UDP port `5353` (`src-tauri/src/discovery/mdns.rs`).
- **Announced Metadata**: Each instance registers its device ID, display name, model/OS platform, app version (`1.0.0`), protocol version (`1.0`), and TCP listening port (`53317`).
- **Browser & Stale Pruning**: A background discovery task continuously browses the subnet and removes peers that have not re-announced within **90 seconds** (pruned on a **15-second** cleanup tick).
- **Network Interfaces**: BeamDrop inspects active non-loopback network interfaces via `local-ip-address` and displays the primary binding IP in the diagnostic strip on **Nearby Devices**.

## Using the Nearby Devices View

Open **Nearby Devices** (`Ctrl/Cmd + D`) to browse peers:

- **Grid & List Modes**: Switch between visual peer cards and a compact endpoint table.
- **Multi-Faceted Filtering**: Search by device name, model, IP, or device ID (`Ctrl/Cmd + F`), filter by platform (`All Platforms`, `Android`, `macOS`, `Windows`, `Linux`), link state (`All Links`, `Connected`, `Disconnected`), or trust level (`Trusted Only`, `Untrusted Only`).
- **Sorting**: Order peers by connection/online status, alphabetical name, or most recently seen.
- **Scan Network**: Triggers `refresh_devices` to force an immediate discovery sweep.
- **Direct Drag-and-Drop**: Drag files or folders directly onto any device card or table row to launch the **Drop Confirm** modal and start transferring immediately.

## Manual IP Connection Fallback

Some enterprise, university, guest Wi-Fi, or segmented VLAN networks block multicast UDP `5353` (**AP/Client Isolation** or disabled mDNS forwarding).

When a peer does not appear automatically:

1. Click **Add Device** in **Nearby Devices** or the top header (`ManualAddModal`).
2. Enter the peer's local IP address (for example `192.168.1.42`) and TCP port (default `53317`).
3. BeamDrop probes the endpoint (`ping_device_ip` / TCP reachability check) and adds the reachable peer so you can connect, pair, or transfer files directly.

## Privacy Alias Mode

If you want to mask your workstation hostname on shared LANs:

- Open **Settings -> Security & Privacy** and toggle **Hide Device Name / Anonymous Alias**.
- When enabled, `PrivacyManager` substitutes an anonymized alias in discovery broadcasts instead of your real device name.
- You can also pause discovery completely via **Settings -> Network** or the privacy toggles without shutting down the entire app.
