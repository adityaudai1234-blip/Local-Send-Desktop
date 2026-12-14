# Receiving Files

Every incoming file or folder proposal passes through explicit consent controls, path sanitization, atomic temporary staging, and SHA-256 verification before landing in your downloads folder.

## Incoming Transfer Approval (`IncomingTransferModal`)

By default (`requireTransferApproval = true`), any incoming transfer opens the **Incoming File / Folder Transfer Request** modal:

- **Sender Identity**: Displays the peer's device name, platform icon, IP address, and transport (`Direct TCP`).
- **60-Second Expiration Timer**: Proposals expire automatically after 60 seconds (`rejectIncomingTransfer(..., "Request expired")`) if untouched.
- **File & Folder Manifest**: Lists file names or relative folder paths, item counts, and total byte size before a single file byte is written.
- **Security Summary**: Confirms traversal validation, automatic collision renaming, and SHA-256 verification.

Click **Accept & Receive** to begin writing chunks, or **Decline** to reject the proposal immediately.

## Destination Folder & Path Expansion

- **Default Location**: `~/Downloads/BeamDrop` on Linux and `%USERPROFILE%\Downloads\BeamDrop` on Windows.
- **Changing Destination**: Open **Settings -> Transfers** or **Settings -> Security & Privacy**, enter your preferred directory (leading `~/` is automatically expanded to your home directory), and save.

## Safe Disk Writes & Verification

During reception (`src-tauri/src/transfers/` and `src-tauri/src/filesystem_security/`):

1. **Path Sanitization**: Untrusted file names and relative paths are validated to reject `..`, leading slashes, null bytes, control characters, Windows drive letters, Windows reserved names (`CON`, `PRN`, `AUX`, `NUL`, `COM1–9`, `LPT1–9`), and symlinks in any ancestor directory.
2. **Atomic `.part` Staging**: Incoming bytes stream to `<filename>.<short_id>.part` inside the validated target directory with buffered disk writes.
3. **Collision Handling**: If the final filename already exists, BeamDrop appends an incremental counter automatically (for example `document (1).pdf`) instead of overwriting existing files.
4. **SHA-256 & Byte Count Check**: Upon completion, the receiver verifies both exact total bytes and the SHA-256 digest before renaming the `.part` file into its final filename.
5. **Cleanup on Failure or Cancel**: Cancelled or mismatched `.part` files are deleted immediately, and leftover `.part` files from crashes are cleaned up at startup by `RecoveryManager::cleanup_expired_part_files()`.

## Optional Trusted Auto-Accept

In **Settings -> Security & Privacy**, you may optionally disable **Require Manual Transfer Approval** and enable **Auto-Accept from Trusted Devices**.

::: warning Understand the Trade-off
Keeping **Require Transfer Approval** enabled is the safest default and enforces explicit consent for every incoming batch. Auto-accept only applies to peers whose pinned Ed25519 identity already matches your **Trusted Devices** registry, and strict key pinning still blocks any peer whose identity key changes.
:::
