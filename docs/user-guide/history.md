# Transfer History & Analytics

BeamDrop records completed, failed, and cancelled transfer sessions locally in SQLite (`beamdrop_transfers.sqlite`) so you can audit past activity without sending telemetry anywhere.

## Transfer History (`Ctrl/Cmd + H`)

At the top of **History**, five summary cards display **Total Transfers**, **Data Transferred**, **Files Sent**, **Files Received**, and **Success Rate**.

### Searching, Filtering & Sorting

- **Search Bar (`Ctrl/Cmd + F`)**: Matches file names, folder names, peer names, or transfer IDs.
- **Direction Toggle**: Switch between `All`, `Sent`, and `Received`.
- **Dropdown Filters**: Filter by **Date Range** (`All Dates`, `Last 24h`, `Last 7 Days`, `Last 30 Days`), **Peer Device**, **File Type** (`All Types`, `Folders`, `Images`, `Videos`, `Audio`, `Documents`, `Archives`, `Other`), and **Status** (`Completed`, `Failed`, `Cancelled`).
- **Sort Order**: Order by **Newest First**, **Oldest First**, **Largest Size**, **Smallest Size**, **Completed First**, or **Failed First** across paginated 12-row pages.

### Per-Session Actions

From any row in the history table, you can:

- **View Details**: Inspect file-level metadata, paths, and status inside `TransferDetailsModal`.
- **Open File**: Launch completed single files directly via the OS handler.
- **Reveal Folder**: Open the destination folder in Nautilus/Files or Windows Explorer.
- **Retry / Re-send**: Restart outgoing, failed, or cancelled sessions.
- **Copy Transfer Info**: Copy a plain-text summary (ID, label, byte size, status) to the clipboard.
- **Delete Record / Clear History**: Removes SQLite metadata only—**your received files and folders on disk are never deleted**.

### Exporting Logs

Use **Export CSV** or **Export JSON** in the History header to download filtered transfer records for record-keeping or troubleshooting (`beamdrop-history-YYYY-MM-DD.csv` / `.json`).

## Local Analytics & Insights

Switch to **Analytics** in the sidebar to inspect historical aggregates computed entirely from local SQLite records:

- Timeframe switcher: **Today**, **Last 7 Days**, **Last 30 Days**, and **All Time**.
- **KPIs**: Total Bytes Sent, Total Bytes Received, Average LAN Speed, and Transfer Success Rate.
- **Daily Transfer Volume Chart**: Side-by-side daily Sent vs. Received bar visualization.
- **Sent vs. Received Ratio & Largest File**: Highlights direction balance and single largest transferred file.
- **Most Frequently Connected Peer Devices**: Ranks your top local peers by session count and total bandwidth exchanged.
