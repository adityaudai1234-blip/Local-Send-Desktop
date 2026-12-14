# File Safety & Path Sanitization

Accepting files and nested folders over a network requires treating every sender-supplied filename and relative path as untrusted input. BeamDrop validates all incoming paths in Rust (`src-tauri/src/filesystem_security/`) before creating directories or opening files.

## Untrusted Path & Filename Sanitization

Before writing any received file or directory (`filename_sanitizer.rs`, `path_validation.rs`):

- **Traversal & Separator Guards**: Rejects `..` parent traversal segments, leading `/` or `\`, embedded null bytes (`\0`), and ASCII control characters.
- **Windows Drive & Reserved Device Names**: Rejects Windows drive prefixes (`C:\...`) and case-insensitive reserved device names such as `CON`, `PRN`, `AUX`, `NUL`, `COM1–COM9`, and `LPT1–LPT9` (including with extensions like `CON.txt`).
- **Download Root Containment**: Resolves targets strictly beneath your configured download folder (`~/Downloads/BeamDrop` by default) and checks `canonical_ancestor.starts_with(&canonical_root)`.

## Symlink Escape Protection

Both sides of a transfer defend against symlink attacks:

- **On Send (`folders/scanner.rs`)**: Symbolic links (`ft.is_symlink()`) inside shared folders are skipped automatically during recursive directory scans.
- **On Receive (`assert_contained_and_no_symlink`)**: Inspects `symlink_metadata` for every ancestor component inside the download root and rejects the write immediately if any component is a symbolic link.

Blocked attempts are logged as `FilesystemBlocked` in the security audit log.

## Atomic `.part` Staging & SHA-256 Verification

BeamDrop never writes directly to final destination paths during an active transfer:

1. Data chunks stream to `<target_filename>.<short_id>.part` inside the validated download subfolder.
2. Restrictive file and directory permissions are applied on creation (`apply_restrictive_dir_permissions` / file mode restrictions on Unix).
3. On finalization, BeamDrop verifies **both exact byte length and the full SHA-256 digest** against the manifest.
4. Only after verification passes is the `.part` file promoted atomically to the final path (using automatic collision renaming like `report (1).pdf` if a file already exists).
5. On rejection, cancellation, checksum mismatch, or startup (`RecoveryManager::cleanup_expired_part_files`), unverified `.part` files are deleted.
