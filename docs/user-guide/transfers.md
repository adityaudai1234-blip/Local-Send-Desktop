# Managing Transfers

The **Transfers** workspace (`Ctrl/Cmd + T`) acts as BeamDrop's real-time transfer queue, batch controller, throughput monitor, and interrupted session recovery panel.

## Filtering & Batch Controls

Use the segmented tabs and direction dropdown at the top of the transfer list:

- **Status Tabs**: **All**, **Active** (`transferring`, `paused`, `waiting_for_approval`, `preparing`, `connecting`), **Queued**, **Completed**, and **Failed** (`failed` / `cancelled`).
- **Direction Filter**: **All Directions**, **Outgoing**, or **Incoming**.
- **Global Quick Actions**: **Pause All**, **Resume All**, **Cancel All**, and **Clear Completed**.
- **Multi-Select Toolbar**: Check individual transfer cards or click **Select All** to run **Pause Selected**, **Resume Selected**, or **Cancel Selected** in one click.

## Priority Scheduling & Anti-Starvation

Each in-progress or queued transfer exposes a priority selector (**Low**, **Normal**, **High**):

- `TransferQueue` and `ConcurrencyCoordinator` enforce your configured slot cap (`1–16` concurrent transfers in **Settings -> Performance**).
- High-priority items move ahead of normal and low items when queue slots open up.
- **Optimize Queue** triggers `optimize_transfer_queue` and applies anti-starvation priority boosts so older low-priority items still complete reliably.

## Adaptive Chunking & I/O Tuning

BeamDrop monitors live socket throughput, RTT latency, disk write throughput, and active buffer memory (`src-tauri/src/adaptive_chunking/` & `io_optimizer/`):

- **Adaptive Mode**: Dynamically scales payload chunks between **64 KB and 4 MB** depending on LAN speed and link quality (`good`, `degraded`, or `congested`).
- **Fixed Mode**: Disable adaptive chunking in **Settings -> Performance** to hold a static default chunk size.
- **Background Execution**: When minimized to the system tray, `BackgroundTransferManager` keeps active jobs progressing and updates tray progress menus.

## Interrupted Transfer Recovery

If a transfer stops mid-stream due to Wi-Fi loss, peer sleep, or process interruption, BeamDrop checks SQLite session state against `.part` staging files (`RecoveryManager`) and displays an **Interrupted Transfers Detected** banner:

- **Resume Session** — continues from verified partial chunks when both peers and `.part` state match safely.
- **Retry Fresh** — discards partial state and restarts the transfer cleanly.
- On startup, stale orphaned `.part` files that are no longer recoverable are pruned automatically.

## Opening Completed Files

Completed items show **Verified (SHA-256)** alongside direct shortcuts to **Open File** (for single files), **Reveal Folder** (opens the destination directory in your OS file manager), **Details** (inspects individual files and checksums), or dismiss from the queue view.
