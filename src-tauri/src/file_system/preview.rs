use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::Read;
use std::path::Path;
use std::time::UNIX_EPOCH;

use super::storage::expand_tilde_path;

const MAX_TEXT_PREVIEW_BYTES: usize = 4096;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FilePreviewMetadata {
    pub file_name: String,
    pub path: String,
    pub size: u64,
    pub modified_at_ms: Option<i64>,
    pub extension: String,
    pub category: String,
    pub mime_type: String,
    pub readable: bool,
    pub text_snippet: Option<String>,
    pub truncated: bool,
}

pub fn inspect_file_metadata(raw_path: &str) -> Result<FilePreviewMetadata, String> {
    let trimmed = raw_path.trim();
    if trimmed.is_empty() {
        return Err("Empty file path provided".to_string());
    }

    let expanded = expand_tilde_path(trimmed);
    let path = expanded.as_path();
    let meta = fs::symlink_metadata(path)
        .map_err(|e| format!("Unable to inspect file permissions or metadata: {}", e))?;

    if meta.file_type().is_symlink() {
        return Err("Refusing to preview symbolic link directly for filesystem safety".to_string());
    }
    if meta.is_dir() {
        return Err("Target path is a directory, not a regular file".to_string());
    }

    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("file")
        .to_string();
    let extension = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();

    let (category, mime_type) = classify_extension(&extension);
    let modified_at_ms = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as i64);

    let mut readable = false;
    let mut text_snippet = None;
    let mut truncated = false;

    if let Ok(mut f) = File::open(path) {
        readable = true;
        // Never read large files into RAM — inspect at most 4 KB strictly for safe text/code/doc metadata
        if matches!(category.as_str(), "code" | "text") {
            let mut buf = vec![0u8; MAX_TEXT_PREVIEW_BYTES];
            if let Ok(read_len) = f.read(&mut buf) {
                buf.truncate(read_len);
                if let Ok(text) = String::from_utf8(buf) {
                    truncated = meta.len() > read_len as u64;
                    text_snippet = Some(text);
                }
            }
        }
    }

    Ok(FilePreviewMetadata {
        file_name,
        path: trimmed.to_string(),
        size: meta.len(),
        modified_at_ms,
        extension,
        category,
        mime_type,
        readable,
        text_snippet,
        truncated,
    })
}

fn classify_extension(ext: &str) -> (String, String) {
    match ext {
        "png" => ("image".into(), "image/png".into()),
        "jpg" | "jpeg" => ("image".into(), "image/jpeg".into()),
        "gif" => ("image".into(), "image/gif".into()),
        "webp" => ("image".into(), "image/webp".into()),
        "svg" => ("image".into(), "image/svg+xml".into()),
        "mp4" | "mov" | "mkv" | "webm" => ("video".into(), format!("video/{}", ext)),
        "mp3" | "wav" | "flac" | "ogg" | "m4a" => ("audio".into(), format!("audio/{}", ext)),
        "pdf" => ("document".into(), "application/pdf".into()),
        "doc" | "docx" | "rtf" => ("document".into(), "application/msword".into()),
        "txt" | "md" | "log" | "csv" => ("text".into(), "text/plain".into()),
        "json" | "toml" | "yaml" | "yml" | "rs" | "ts" | "tsx" | "js" | "jsx" | "css" | "html" => {
            ("code".into(), "text/plain".into())
        }
        "zip" | "tar" | "gz" | "7z" | "rar" => ("archive".into(), "application/zip".into()),
        _ => ("other".into(), "application/octet-stream".into()),
    }
}
