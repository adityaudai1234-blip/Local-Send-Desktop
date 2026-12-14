# Network Monitoring

BeamDrop exposes live local-network telemetry from its Rust `ConnectionManager` and `ThroughputMonitor` without transmitting any metrics off your machine.

## Network Communications Service Card

On the **Dashboard**, `NetworkStatusCard` summarizes the TCP socket daemon (`src-tauri/src/networking/connection_manager.rs`) and refreshes stats every 3 seconds:

- **Service State**: `Listening (Port 53317)` or `Service Suspended`.
- **Start / Stop Service**: Calls `start_network_service` or `stop_network_service` cleanly to pause or resume incoming TCP acceptance and peer heartbeats.
- **Active Peers**: Number of currently authenticated peer sessions (`MAX_CONCURRENT_CONNECTIONS = 32`).
- **Local Interface**: Bound local IPv4 interface IP and socket port (`53317`).
- **LAN Sent (Tx) / Recv (Rx)**: Cumulative bytes sent/received, frame counts, and daemon uptime (`uptimeSeconds`).

## Real-Time Throughput & Resource Metrics

On the **Transfers** page, two live telemetry panels and `ThroughputGraph` show engine performance in real time:

| Card | Metrics Tracked |
| :--- | :--- |
| **Network Performance** | Upload speed, Download speed, Peak speed, Average RTT latency (ms), active link quality (`good`, `degraded`, `congested`), interface IP, and Tx/Rx totals |
| **Transfer Engine Performance** | Adaptive vs. Fixed chunk mode, active chunk size (`64 KB – 4 MB`), active/queued transfers, Disk Write speed, Buffer Memory usage, retry/failure counters, concurrency slots, active file handles, and free disk space |

You can pause, resume, or clear the live `ThroughputGraph` timeline directly from its card toolbar, or toggle it globally in **Settings -> Performance**.

## Per-Device Connection Inspection

Open **Nearby Devices** and click **Details** (or click a device's title) to open **Device Details**, which displays:

- Live connection state (`Connected`, `Authenticating`, or `Discovered / Standby`)
- Round-trip latency (`RTT Latency`) and cumulative bytes exchanged with that peer
- Local `ipAddress:port`, protocol version, and pinned Ed25519 key version
- Quick **Connect**, **Disconnect**, **Verify Identity**, and **Send Files** actions
