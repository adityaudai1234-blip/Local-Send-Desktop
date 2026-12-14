# Sending Files & Folders

BeamDrop sends individual files, multi-file batches, and nested folder trees directly over encrypted TCP connections on port `53317`.

## Staging Items to Send

You can stage files or folders in four ways:

- **Dashboard Dropzone**: Drag and drop files or folders onto the Dashboard card, or click **Select Files** / **Select Folder**.
- **Global Window Drop**: Drag files or folders anywhere onto the BeamDrop window to reveal the full-window drop overlay.
- **Device Card Drop**: Drop files or folders directly onto a specific peer card in **Nearby Devices** to open the **Drop Confirm** modal and send to that peer immediately.
- **Keyboard Shortcuts / Tray Menu**: Press `Ctrl/Cmd + O` (files), `Ctrl/Cmd + Shift + O` (folder), or select **Send Files** / **Send Folder** from the system tray menu.

::: tip Tauri Native Paths vs. Browser Drag-and-Drop
When running the native BeamDrop desktop binary, `select_files` and `select_folder` resolve real local filesystem paths so large files and multi-gigabyte folders can stream directly from disk without buffering entire payloads into browser memory.
:::

## Folder Scanning Rules

When you choose a folder (`src-tauri/src/folders/scanner.rs`):

- **Recursive Traversal**: All subdirectories are walked recursively and their relative paths are normalized with forward slashes (`/`).
- **Empty Directories Preserved**: Directories containing zero children are explicitly recorded (`application/x-directory`) so the receiver recreates your full tree structure cleanly.
- **Symlinks Skipped**: Symbolic links (`ft.is_symlink()`) are skipped automatically during folder scans to prevent directory loops and accidental leakage of files outside the selected folder.
- **Metadata Captured**: Each entry records file name, relative path, byte size, detected MIME type, and modification timestamp.

## Selecting Recipients & Priority

Once files or folders are staged:

1. Select one or multiple target devices from **Dashboard**, **Nearby Devices**, or **Device Details**.
2. Choose transfer **Priority** (`Low`, `Normal`, `High`) if multiple transfers are queued (`High` transfers advance ahead in the queue while anti-starvation boosts prevent `Low` jobs from waiting indefinitely).
3. Click **Send** to dispatch a transfer proposal to each chosen peer (`waiting_for_approval`) or begin streaming immediately if the peer opted into trusted auto-accept.

## Concurrent Multi-Recipient Sharing

Sending to several peers at once creates tracked transfer sessions coordinated by `ConcurrencyCoordinator` (configurable between `1` and `16` concurrent slots in **Settings -> Performance**). You can monitor every recipient's individual progress bar, throughput, and ETA from the **Transfers** page.
