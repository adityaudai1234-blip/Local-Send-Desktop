use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use uuid::Uuid;

pub const MAX_LOG_ENTRIES: usize = 1000;
pub const MAX_LOG_FILE_BYTES: u64 = 2 * 1024 * 1024; // 2 MB rotating window
pub const MAX_ROTATED_FILES: usize = 2;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "UPPERCASE")]
pub enum LogLevel {
    ERROR = 1,
    WARN = 2,
    INFO = 3,
    DEBUG = 4,
    TRACE = 5,
}

impl LogLevel {
    pub fn as_str(&self) -> &'static str {
        match self {
            LogLevel::ERROR => "ERROR",
            LogLevel::WARN => "WARN",
            LogLevel::INFO => "INFO",
            LogLevel::DEBUG => "DEBUG",
            LogLevel::TRACE => "TRACE",
        }
    }

    pub fn from_str_lossy(raw: &str) -> Self {
        match raw.trim().to_ascii_uppercase().as_str() {
            "ERROR" => LogLevel::ERROR,
            "WARN" | "WARNING" => LogLevel::WARN,
            "DEBUG" => LogLevel::DEBUG,
            "TRACE" => LogLevel::TRACE,
            _ => LogLevel::INFO,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApplicationLogEntry {
    pub id: String,
    pub timestamp: i64,
    pub level: LogLevel,
    pub component: String,
    pub message: String,
    pub context: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticsSummary {
    pub app_version: String,
    pub protocol_version: String,
    pub os: String,
    pub arch: String,
    pub log_level: LogLevel,
    pub log_file_path: Option<String>,
    pub log_file_bytes: u64,
    pub buffered_entries: usize,
    pub active_connections: usize,
    pub active_transfers: usize,
    pub trusted_devices_count: usize,
    pub strict_identity_pinning: bool,
    pub discovery_active: bool,
    pub generated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticsExportBundle {
    pub summary: DiagnosticsSummary,
    pub recent_logs: Vec<ApplicationLogEntry>,
    pub exported_at: i64,
    pub sanitized: bool,
}

pub struct DiagnosticsLogger {
    entries: Arc<Mutex<VecDeque<ApplicationLogEntry>>>,
    level: Arc<Mutex<LogLevel>>,
    log_dir: Option<PathBuf>,
    max_file_bytes: u64,
    write_lock: Mutex<()>,
}

impl DiagnosticsLogger {
    pub fn new(log_dir: Option<PathBuf>) -> Self {
        Self::with_max_bytes(log_dir, MAX_LOG_FILE_BYTES)
    }

    pub fn with_max_bytes(log_dir: Option<PathBuf>, max_file_bytes: u64) -> Self {
        if let Some(ref dir) = log_dir {
            let _ = fs::create_dir_all(dir);
            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                let _ = fs::set_permissions(dir, fs::Permissions::from_mode(0o700));
            }
        }

        Self {
            entries: Arc::new(Mutex::new(VecDeque::with_capacity(MAX_LOG_ENTRIES))),
            level: Arc::new(Mutex::new(LogLevel::INFO)),
            log_dir,
            max_file_bytes: max_file_bytes.max(1024),
            write_lock: Mutex::new(()),
        }
    }

    pub fn get_level(&self) -> LogLevel {
        *self.level.lock().unwrap_or_else(|e| e.into_inner())
    }

    pub fn set_level(&self, level: LogLevel) {
        *self.level.lock().unwrap_or_else(|e| e.into_inner()) = level;
        self.log(
            LogLevel::INFO,
            "diagnostics",
            &format!("Application log level updated to {}", level.as_str()),
            None,
        );
    }

    /// Strict redaction: removes PEM key blocks, auth tokens, shared secrets, passwords,
    /// and truncates overly long payloads so file contents or binary dumps never leak into logs.
    pub fn sanitize_log_text(input: &str) -> String {
        let mut out = input.trim().to_string();

        let upper = out.to_ascii_uppercase();
        if upper.contains("BEGIN PRIVATE KEY")
            || upper.contains("BEGIN RSA")
            || upper.contains("BEGIN EC")
            || upper.contains("BEGIN OPENSSH PRIVATE KEY")
        {
            return "[REDACTED CRYPTOGRAPHIC KEY MATERIAL]".to_string();
        }

        let markers = [
            "private_key=",
            "privateKey=",
            "shared_secret=",
            "sharedSecret=",
            "secret=",
            "auth_token=",
            "authToken=",
            "session_key=",
            "sessionKey=",
            "password=",
            "token=",
            "seed=",
            "Bearer ",
            "bearer ",
        ];

        for marker in markers {
            if let Some(idx) = out.find(marker) {
                let prefix = &out[..idx + marker.len()];
                out = format!("{}[REDACTED]", prefix);
            }
        }

        if out.len() > 512 {
            let truncated: String = out.chars().take(509).collect();
            out = format!("{}...", truncated);
        }

        out
    }

    pub fn log(
        &self,
        level: LogLevel,
        component: &str,
        message: &str,
        context: Option<&str>,
    ) {
        let configured = self.get_level();
        if level > configured {
            return;
        }

        let entry = ApplicationLogEntry {
            id: Uuid::new_v4().to_string(),
            timestamp: Utc::now().timestamp_millis(),
            level,
            component: component.trim().to_string(),
            message: Self::sanitize_log_text(message),
            context: context.map(Self::sanitize_log_text),
        };

        {
            let mut buf = self.entries.lock().unwrap_or_else(|e| e.into_inner());
            if buf.len() >= MAX_LOG_ENTRIES {
                buf.pop_front();
            }
            buf.push_back(entry.clone());
        }

        if let Some(ref dir) = self.log_dir {
            self.write_rotating_line(dir, &entry);
        }
    }

    fn write_rotating_line(&self, dir: &Path, entry: &ApplicationLogEntry) {
        let _guard = self.write_lock.lock().unwrap_or_else(|e| e.into_inner());
        let active_path = dir.join("beamdrop.log");

        if let Ok(meta) = fs::metadata(&active_path) {
            if meta.len() >= self.max_file_bytes {
                Self::rotate_files(dir);
            }
        }

        if let Ok(mut file) = OpenOptions::new()
            .create(true)
            .append(true)
            .open(&active_path)
        {
            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                let _ = fs::set_permissions(&active_path, fs::Permissions::from_mode(0o600));
            }
            let ts = chrono::DateTime::from_timestamp_millis(entry.timestamp)
                .map(|dt| dt.to_rfc3339())
                .unwrap_or_else(|| entry.timestamp.to_string());
            let ctx = entry
                .context
                .as_deref()
                .map(|c| format!(" | {}", c))
                .unwrap_or_default();
            let _ = writeln!(
                file,
                "[{}] [{}] [{}] {}{}",
                ts,
                entry.level.as_str(),
                entry.component,
                entry.message,
                ctx
            );
        }
    }

    fn rotate_files(dir: &Path) {
        for idx in (1..=MAX_ROTATED_FILES).rev() {
            let target = dir.join(format!("beamdrop.log.{}", idx));
            if idx == MAX_ROTATED_FILES && target.exists() {
                let _ = fs::remove_file(&target);
            }
            let src = if idx == 1 {
                dir.join("beamdrop.log")
            } else {
                dir.join(format!("beamdrop.log.{}", idx - 1))
            };
            if src.exists() {
                let _ = fs::rename(&src, &target);
            }
        }
    }

    pub fn get_logs(&self, level_filter: Option<LogLevel>, limit: usize) -> Vec<ApplicationLogEntry> {
        let buf = self.entries.lock().unwrap_or_else(|e| e.into_inner());
        let capped = limit.clamp(1, MAX_LOG_ENTRIES);
        buf.iter()
            .rev()
            .filter(|entry| {
                level_filter
                    .map(|lvl| entry.level <= lvl)
                    .unwrap_or(true)
            })
            .take(capped)
            .cloned()
            .collect()
    }

    pub fn clear_logs(&self) -> usize {
        let mut buf = self.entries.lock().unwrap_or_else(|e| e.into_inner());
        let count = buf.len();
        buf.clear();
        drop(buf);

        if let Some(ref dir) = self.log_dir {
            let _guard = self.write_lock.lock().unwrap_or_else(|e| e.into_inner());
            let active = dir.join("beamdrop.log");
            let _ = fs::remove_file(&active);
            for idx in 1..=MAX_ROTATED_FILES {
                let _ = fs::remove_file(dir.join(format!("beamdrop.log.{}", idx)));
            }
        }

        count
    }

    pub fn active_log_file_info(&self) -> (Option<String>, u64) {
        if let Some(ref dir) = self.log_dir {
            let p = dir.join("beamdrop.log");
            let size = fs::metadata(&p).map(|m| m.len()).unwrap_or(0);
            (Some(p.to_string_lossy().to_string()), size)
        } else {
            (None, 0)
        }
    }

    pub fn buffered_count(&self) -> usize {
        self.entries.lock().unwrap_or_else(|e| e.into_inner()).len()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitizes_secrets_and_pem_material() {
        let s1 = DiagnosticsLogger::sanitize_log_text(
            "Handshake debug private_key=abcdef1234567890",
        );
        assert!(!s1.contains("abcdef1234567890"));
        assert!(s1.contains("[REDACTED]"));

        let s2 = DiagnosticsLogger::sanitize_log_text(
            "-----BEGIN PRIVATE KEY-----\nMIIEvQ...\n-----END PRIVATE KEY-----",
        );
        assert_eq!(s2, "[REDACTED CRYPTOGRAPHIC KEY MATERIAL]");

        let s3 = DiagnosticsLogger::sanitize_log_text("Authorization: Bearer super_secret_jwt");
        assert!(!s3.contains("super_secret_jwt"));
    }

    #[test]
    fn respects_log_levels_and_rotation() {
        let temp_dir = std::env::temp_dir().join(format!("beamdrop_diag_{}", Uuid::new_v4()));
        let logger = DiagnosticsLogger::with_max_bytes(Some(temp_dir.clone()), 1024);

        logger.log(LogLevel::TRACE, "test", "trace ignored", None);
        assert_eq!(logger.buffered_count(), 0);

        logger.set_level(LogLevel::DEBUG);
        for i in 0..40 {
            logger.log(
                LogLevel::INFO,
                "transfer",
                &format!("Chunk verification benchmark sample index {} completed cleanly", i),
                None,
            );
        }

        let infos = logger.get_logs(Some(LogLevel::INFO), 50);
        assert!(!infos.is_empty());
        assert!(temp_dir.join("beamdrop.log").exists());
        assert!(temp_dir.join("beamdrop.log.1").exists());

        let cleared = logger.clear_logs();
        assert!(cleared > 0);
        assert_eq!(logger.buffered_count(), 0);

        let _ = fs::remove_dir_all(&temp_dir);
    }
}
