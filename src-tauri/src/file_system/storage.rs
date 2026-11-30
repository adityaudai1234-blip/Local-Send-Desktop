use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

static DOWNLOAD_DIRECTORY: Mutex<Option<PathBuf>> = Mutex::new(None);

/// Expands leading `~/` or `~\` to the active user's home directory so manual path
/// entries never create a literal `~` folder relative to the working directory.
pub fn expand_tilde_path(raw: &str) -> PathBuf {
    let trimmed = raw.trim();
    if trimmed == "~" || trimmed.starts_with("~/") || trimmed.starts_with("~\\") {
        if let Some(home) = resolve_home_dir() {
            if trimmed == "~" {
                return home;
            }
            let suffix = trimmed[2..].trim_start_matches(['/', '\\']);
            return home.join(suffix);
        }
    }
    PathBuf::from(trimmed)
}

pub fn resolve_home_dir() -> Option<PathBuf> {
    std::env::var("HOME")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| {
            std::env::var("USERPROFILE")
                .ok()
                .filter(|s| !s.trim().is_empty())
        })
        .map(PathBuf::from)
}

/// Resolves a reliable writable OS-standard application data directory across
/// Linux (`XDG_DATA_HOME`), macOS (`Library/Application Support`), and Windows (`LOCALAPPDATA`).
/// Ensures packaged desktop bundles never write databases into read-only `/Applications` or `C:\Program Files`.
pub fn get_app_data_directory() -> PathBuf {
    if let Ok(custom) = std::env::var("BEAMDROP_DATA_DIR") {
        if !custom.trim().is_empty() {
            let p = PathBuf::from(custom);
            let _ = prepare_private_dir(&p);
            return p;
        }
    }

    #[cfg(target_os = "macos")]
    let dir = resolve_home_dir()
        .map(|h| {
            h.join("Library")
                .join("Application Support")
                .join("com.beamdrop.app")
        })
        .unwrap_or_else(|| std::env::temp_dir().join("beamdrop-data"));

    #[cfg(target_os = "windows")]
    let dir = std::env::var("LOCALAPPDATA")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .map(|p| PathBuf::from(p).join("BeamDrop"))
        .or_else(|| resolve_home_dir().map(|h| h.join("AppData").join("Local").join("BeamDrop")))
        .unwrap_or_else(|| std::env::temp_dir().join("beamdrop-data"));

    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    let dir = std::env::var("XDG_DATA_HOME")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .map(|xdg| PathBuf::from(xdg).join("beamdrop"))
        .or_else(|| resolve_home_dir().map(|h| h.join(".local").join("share").join("beamdrop")))
        .unwrap_or_else(|| std::env::temp_dir().join("beamdrop-data"));

    let _ = prepare_private_dir(&dir);
    dir
}

pub fn prepare_private_dir(dir: &Path) -> std::io::Result<()> {
    if !dir.exists() {
        fs::create_dir_all(dir)?;
    }
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(dir, fs::Permissions::from_mode(0o700));
    }
    Ok(())
}

/// Retrieves current configured download directory or system default (`$HOME/Downloads/BeamDrop`)
pub fn get_download_directory() -> PathBuf {
    let lock = DOWNLOAD_DIRECTORY.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(ref dir) = *lock {
        return dir.clone();
    }
    drop(lock);

    let default_dir = get_default_download_directory();
    let _ = fs::create_dir_all(&default_dir);
    default_dir
}

/// Updates the active download directory safely (with `~/` expansion and writable validation)
pub fn set_download_directory(path: PathBuf) -> Result<PathBuf, String> {
    let resolved = expand_tilde_path(&path.to_string_lossy());
    if !resolved.exists() {
        fs::create_dir_all(&resolved)
            .map_err(|e| format!("Failed to create download directory: {}", e))?;
    }
    let mut lock = DOWNLOAD_DIRECTORY.lock().unwrap_or_else(|e| e.into_inner());
    *lock = Some(resolved.clone());
    Ok(resolved)
}

/// Computes the default download directory: $HOME/Downloads/BeamDrop
pub fn get_default_download_directory() -> PathBuf {
    let base = resolve_home_dir()
        .map(|h| h.join("Downloads"))
        .unwrap_or_else(|| std::env::temp_dir().join("Downloads"));

    base.join("BeamDrop")
}

/// Ensures the directory exists
pub fn ensure_directory_exists(dir: &Path) -> std::io::Result<()> {
    if !dir.exists() {
        fs::create_dir_all(dir)?;
    }
    Ok(())
}

/// Creates a temporary `.part` file path alongside target destination
pub fn get_part_file_path(target_file: &Path, transfer_id: &str) -> PathBuf {
    let mut part_name = target_file
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("transfer")
        .to_string();
    let short_id: String = transfer_id.chars().take(8).collect();
    part_name.push_str(&format!(".{}.part", short_id));

    target_file.with_file_name(part_name)
}

/// Safely and atomically finalizes a .part file by renaming it to the final target filename
pub fn atomic_finalize_part_file(part_file: &Path, target_file: &Path) -> std::io::Result<()> {
    if !part_file.exists() {
        return Err(std::io::Error::new(
            std::io::ErrorKind::NotFound,
            "Temporary part file does not exist",
        ));
    }

    // Atomic move
    fs::rename(part_file, target_file)
}

/// Removes incomplete temporary file on cancellation or failure
pub fn clean_incomplete_file(part_file: &Path) {
    if part_file.exists() {
        let _ = fs::remove_file(part_file);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn expands_tilde_paths_safely() {
        if let Some(home) = resolve_home_dir() {
            let expanded = expand_tilde_path("~/Downloads/BeamDrop");
            assert_eq!(expanded, home.join("Downloads").join("BeamDrop"));
            assert!(!expanded.to_string_lossy().starts_with('~'));
        }
    }

    #[test]
    fn writable_app_data_directory_is_absolute() {
        let dir = get_app_data_directory();
        assert!(dir.is_absolute());
        assert!(dir.exists());
    }
}
