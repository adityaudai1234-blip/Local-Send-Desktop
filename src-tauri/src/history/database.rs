use rusqlite::{Connection, Result as SqlResult};

pub fn configure_pragmas(conn: &Connection) -> SqlResult<()> {
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;
         PRAGMA busy_timeout = 5000;
         PRAGMA foreign_keys = ON;",
    )
}

/// Opens a file-backed SQLite database and runs `PRAGMA quick_check`.
/// If the file is corrupted on disk, backs it up as `.corrupt.<timestamp>.bak`
/// and initializes a clean database rather than failing startup.
pub fn open_resilient_connection(db_path: &str) -> SqlResult<Connection> {
    if let Some(parent) = std::path::Path::new(db_path).parent() {
        if !parent.as_os_str().is_empty() && !parent.exists() {
            let _ = std::fs::create_dir_all(parent);
        }
    }

    match Connection::open(db_path) {
        Ok(conn) => {
            let _ = configure_pragmas(&conn);
            let check_ok = conn
                .query_row("PRAGMA quick_check(1)", [], |r| r.get::<_, String>(0))
                .map(|res| res.eq_ignore_ascii_case("ok"))
                .unwrap_or(false);

            if check_ok {
                return Ok(conn);
            }
            drop(conn);
        }
        Err(_) => {}
    }

    let p = std::path::Path::new(db_path);
    if p.exists() {
        let backup = format!(
            "{}.corrupt.{}.bak",
            db_path,
            chrono::Utc::now().timestamp()
        );
        let _ = std::fs::rename(p, &backup);
        let _ = std::fs::remove_file(format!("{}-wal", db_path));
        let _ = std::fs::remove_file(format!("{}-shm", db_path));
    }

    let fresh = Connection::open(db_path)?;
    configure_pragmas(&fresh)?;
    Ok(fresh)
}

/// Creates a backup copy of a file-backed SQLite database prior to running
/// forward schema migrations so user history/devices can always be recovered.
pub fn create_migration_backup(db_path: &str, target_version: u32) -> Option<String> {
    let p = std::path::Path::new(db_path);
    if !p.exists() {
        return None;
    }
    let backup = format!(
        "{}.pre_v{}.{}.bak",
        db_path,
        target_version,
        chrono::Utc::now().timestamp()
    );
    if std::fs::copy(p, &backup).is_ok() {
        Some(backup)
    } else {
        None
    }
}

pub fn init_database(conn: &Connection) -> SqlResult<()> {
    let _ = configure_pragmas(conn);
    conn.execute_batch(
        "PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS schema_migrations (
            version INTEGER PRIMARY KEY,
            applied_at INTEGER NOT NULL,
            description TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS transfers (
            transfer_id TEXT PRIMARY KEY,
            direction TEXT NOT NULL,
            sender_id TEXT NOT NULL,
            sender_name TEXT NOT NULL,
            recipient_id TEXT NOT NULL,
            recipient_name TEXT NOT NULL,
            recipient_ip TEXT,
            total_bytes INTEGER NOT NULL,
            bytes_transferred INTEGER NOT NULL,
            speed_bps INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL,
            priority INTEGER NOT NULL DEFAULT 2,
            is_folder INTEGER NOT NULL DEFAULT 0,
            root_name TEXT NOT NULL,
            file_count INTEGER NOT NULL DEFAULT 1,
            started_at INTEGER NOT NULL,
            completed_at INTEGER,
            error_message TEXT,
            destination_directory TEXT
        );

        CREATE TABLE IF NOT EXISTS transfer_files (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            transfer_id TEXT NOT NULL,
            file_id TEXT NOT NULL,
            file_name TEXT NOT NULL,
            relative_path TEXT,
            file_size INTEGER NOT NULL,
            mime_type TEXT NOT NULL,
            bytes_transferred INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL,
            sha256_checksum TEXT,
            is_verified INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (transfer_id) REFERENCES transfers(transfer_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS transfer_devices (
            device_id TEXT PRIMARY KEY,
            device_name TEXT NOT NULL,
            platform TEXT NOT NULL,
            last_ip TEXT,
            total_transfers INTEGER NOT NULL DEFAULT 0,
            total_bytes INTEGER NOT NULL DEFAULT 0,
            last_transfer_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS transfer_queue (
            transfer_id TEXT PRIMARY KEY,
            priority INTEGER NOT NULL DEFAULT 2,
            queue_position INTEGER NOT NULL DEFAULT 0,
            enqueued_at INTEGER NOT NULL,
            state TEXT NOT NULL,
            FOREIGN KEY (transfer_id) REFERENCES transfers(transfer_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS transfer_statistics (
            stat_date TEXT PRIMARY KEY,
            bytes_sent INTEGER NOT NULL DEFAULT 0,
            bytes_received INTEGER NOT NULL DEFAULT 0,
            files_sent INTEGER NOT NULL DEFAULT 0,
            files_received INTEGER NOT NULL DEFAULT 0,
            success_count INTEGER NOT NULL DEFAULT 0,
            failed_count INTEGER NOT NULL DEFAULT 0
        );

        CREATE INDEX IF NOT EXISTS idx_transfers_started_at ON transfers(started_at DESC);
        CREATE INDEX IF NOT EXISTS idx_transfers_status ON transfers(status);
        CREATE INDEX IF NOT EXISTS idx_transfers_direction ON transfers(direction);
        CREATE INDEX IF NOT EXISTS idx_transfers_root_name ON transfers(root_name);
        CREATE INDEX IF NOT EXISTS idx_transfer_files_tx ON transfer_files(transfer_id);
        CREATE INDEX IF NOT EXISTS idx_transfer_queue_priority ON transfer_queue(priority DESC, enqueued_at ASC);"
    )?;

    // Idempotent migration tracking
    let _ = conn.execute(
        "INSERT OR IGNORE INTO schema_migrations (version, applied_at, description) VALUES (?1, ?2, ?3)",
        rusqlite::params![
            1,
            chrono::Utc::now().timestamp_millis(),
            "Phase 5 schema: transfers, transfer_files, transfer_devices, transfer_queue, transfer_statistics"
        ],
    );

    Ok(())
}
