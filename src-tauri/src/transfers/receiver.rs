use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Instant;
use tokio::fs::{File, OpenOptions};
use tokio::io::{AsyncWriteExt, BufWriter};
use tokio::sync::Mutex;

use super::metadata::TransferFileItem;
use super::verification::StreamHasher;
use crate::file_system::filename::resolve_conflict;
use crate::file_system::storage::get_download_directory;
use crate::filesystem_security::{
    apply_restrictive_file_permissions, cleanup_part_file, resolve_safe_destination,
    safe_part_file_path, sanitize_untrusted_filename, secure_finalize_part_file,
};
use crate::io_optimizer::{
    check_available_disk_space, checked_next_offset, ChunkBufferPool, BATCHED_FLUSH_INTERVAL_BYTES,
    WRITE_BUFFER_CAPACITY,
};
use crate::throughput_monitor::ThroughputMonitor;

pub struct ActiveFileReceive {
    pub file_id: String,
    pub download_root: PathBuf,
    pub target_path: PathBuf,
    pub part_path: PathBuf,
    pub writer: BufWriter<File>,
    pub stream_hasher: StreamHasher,
    pub bytes_written: u64,
    pub unflushed_bytes: u64,
    pub expected_size: u64,
}

pub struct FileReceiver {
    pub active_files: Arc<Mutex<HashMap<String, ActiveFileReceive>>>,
    pub buffer_pool: Arc<ChunkBufferPool>,
    pub throughput_monitor: Arc<ThroughputMonitor>,
}

impl FileReceiver {
    pub fn new(
        buffer_pool: Arc<ChunkBufferPool>,
        throughput_monitor: Arc<ThroughputMonitor>,
    ) -> Self {
        Self {
            active_files: Arc::new(Mutex::new(HashMap::new())),
            buffer_pool,
            throughput_monitor,
        }
    }

    /// Initializes a hardened buffered receiving slot strictly contained inside `download_dir`,
    /// performing preflight disk space verification and enforcing symlink/path containment.
    pub async fn prepare_file_reception(
        &self,
        transfer_id: &str,
        file_item: &TransferFileItem,
    ) -> Result<PathBuf, String> {
        let download_dir = get_download_directory();

        if file_item.is_directory {
            let rel = file_item
                .relative_path
                .as_deref()
                .unwrap_or(&file_item.name);
            return resolve_safe_destination(&download_dir, &file_item.name, Some(rel), true);
        }

        let space = check_available_disk_space(&download_dir, file_item.size);
        if !space.sufficient {
            return Err(space.message);
        }

        let prepared = resolve_safe_destination(
            &download_dir,
            &file_item.name,
            file_item.relative_path.as_deref(),
            false,
        )?;

        let target_path = if prepared.exists() {
            let safe_leaf = sanitize_untrusted_filename(&file_item.name)?;
            if let Some(parent) = prepared.parent() {
                resolve_conflict(parent, &safe_leaf)
            } else {
                resolve_conflict(&download_dir, &safe_leaf)
            }
        } else {
            prepared
        };

        let part_path = safe_part_file_path(&download_dir, &target_path, transfer_id)?;

        let raw_file = OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(true)
            .open(&part_path)
            .await
            .map_err(|e| format!("Failed to create part file {}: {}", part_path.display(), e))?;

        apply_restrictive_file_permissions(&part_path);
        self.buffer_pool.increment_file_handles();

        let buffered_writer = BufWriter::with_capacity(WRITE_BUFFER_CAPACITY, raw_file);

        let active_receive = ActiveFileReceive {
            file_id: file_item.file_id.clone(),
            download_root: download_dir,
            target_path: target_path.clone(),
            part_path,
            writer: buffered_writer,
            stream_hasher: StreamHasher::new(),
            bytes_written: 0,
            unflushed_bytes: 0,
            expected_size: file_item.size,
        };

        let mut lock = self.active_files.lock().await;
        lock.insert(file_item.file_id.clone(), active_receive);

        Ok(target_path)
    }

    pub async fn write_chunk(
        &self,
        file_id: &str,
        offset: u64,
        chunk_data: &[u8],
    ) -> Result<u64, String> {
        let mut lock = self.active_files.lock().await;
        let active = match lock.get_mut(file_id) {
            Some(a) => a,
            None => return Err(format!("No active reception found for file_id {}", file_id)),
        };

        if offset != active.bytes_written {
            return Err(format!(
                "Out-of-order chunk offset: expected {}, received {}",
                active.bytes_written, offset
            ));
        }

        let next_total = checked_next_offset(active.bytes_written, chunk_data.len())?;
        if next_total > active.expected_size {
            return Err(format!(
                "Incoming chunk exceeds declared file size ({} > {})",
                next_total, active.expected_size
            ));
        }

        let start = Instant::now();
        active
            .writer
            .write_all(chunk_data)
            .await
            .map_err(|e| format!("Disk write error on part file: {}", e))?;

        active.stream_hasher.update(chunk_data);
        active.bytes_written = next_total;
        active.unflushed_bytes = active
            .unflushed_bytes
            .saturating_add(chunk_data.len() as u64);

        if active.unflushed_bytes >= BATCHED_FLUSH_INTERVAL_BYTES {
            active
                .writer
                .flush()
                .await
                .map_err(|e| format!("Batched flush failed: {}", e))?;
            active.unflushed_bytes = 0;
        }

        let elapsed_us = start.elapsed().as_micros() as u64;
        self.throughput_monitor
            .record_disk_write(chunk_data.len() as u64, elapsed_us);
        self.throughput_monitor
            .record_download(chunk_data.len() as u64);

        Ok(active.bytes_written)
    }

    /// Flushes remaining buffered writes, enforces exact byte count match against declared size,
    /// verifies SHA-256 checksum, enforces strict path containment, atomically moves `.part` to target,
    /// and sets `0o600` permissions.
    pub async fn finalize_file_reception(
        &self,
        file_id: &str,
        sender_sha256: &str,
    ) -> Result<PathBuf, String> {
        let mut active = {
            let mut lock = self.active_files.lock().await;
            lock.remove(file_id)
                .ok_or_else(|| format!("Active reception not found for file {}", file_id))?
        };

        if let Err(e) = active.writer.flush().await {
            drop(active.writer);
            cleanup_part_file(&active.part_path);
            self.buffer_pool.decrement_file_handles();
            return Err(format!(
                "Failed to flush part file before verification: {}",
                e
            ));
        }

        let inner_file = active.writer.into_inner();
        let _ = inner_file.sync_data().await;
        drop(inner_file);
        self.buffer_pool.decrement_file_handles();

        if active.bytes_written != active.expected_size {
            cleanup_part_file(&active.part_path);
            return Err(format!(
                "Truncated transfer rejected: received {} bytes of declared {} bytes",
                active.bytes_written, active.expected_size
            ));
        }

        let receiver_sha256 = active.stream_hasher.finalize_hex();
        if !receiver_sha256.eq_ignore_ascii_case(sender_sha256) {
            cleanup_part_file(&active.part_path);
            return Err(format!(
                "Integrity verification failed! Sender: {}, Receiver: {}",
                sender_sha256, receiver_sha256
            ));
        }

        secure_finalize_part_file(
            &active.download_root,
            &active.part_path,
            &active.target_path,
        )?;

        Ok(active.target_path)
    }

    pub async fn cancel_file_reception(&self, file_id: &str) {
        let mut lock = self.active_files.lock().await;
        if let Some(active) = lock.remove(file_id) {
            drop(active.writer);
            self.buffer_pool.decrement_file_handles();
            cleanup_part_file(&active.part_path);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::file_system::storage::set_download_directory;
    use crate::transfers::metadata::TransferStatus;
    use sha2::{Digest, Sha256};

    fn make_receiver() -> FileReceiver {
        let pool = Arc::new(ChunkBufferPool::new());
        let tm = Arc::new(ThroughputMonitor::new(64 * 1024));
        FileReceiver::new(pool, tm)
    }

    #[tokio::test]
    async fn streams_chunks_verifies_sha256_and_handles_unicode_and_zero_byte_files() {
        let dir = std::env::temp_dir().join(format!("beamdrop_rx_{}", uuid::Uuid::new_v4()));
        set_download_directory(dir.clone()).unwrap();
        let receiver = make_receiver();

        // 1. Multi-chunk binary payload with Unicode + special chars filename
        let mut payload = Vec::with_capacity(200_000);
        for i in 0..200_000usize {
            payload.push(((i * 31) % 251) as u8);
        }
        let expected_hash = hex::encode(Sha256::digest(&payload));

        let item = TransferFileItem {
            file_id: "file-unicode-1".to_string(),
            name: "r\u{00e9}sum\u{00e9} [final] (2026) #1.bin".to_string(),
            size: payload.len() as u64,
            mime_type: "application/octet-stream".to_string(),
            path: None,
            relative_path: Some("docs/r\u{00e9}sum\u{00e9} [final] (2026) #1.bin".to_string()),
            is_directory: false,
            sha256_checksum: None,
            is_verified: false,
            bytes_transferred: 0,
            status: TransferStatus::Transferring,
        };

        receiver
            .prepare_file_reception("tx-ok-1", &item)
            .await
            .unwrap();

        let mut offset = 0u64;
        for chunk in payload.chunks(32768) {
            offset = receiver
                .write_chunk(&item.file_id, offset, chunk)
                .await
                .unwrap();
        }
        assert_eq!(offset, payload.len() as u64);

        let finalized = receiver
            .finalize_file_reception(&item.file_id, &expected_hash)
            .await
            .unwrap();
        assert!(finalized.exists());
        assert_eq!(std::fs::read(&finalized).unwrap(), payload);

        // 2. Zero-byte empty file verification
        let empty_hash = hex::encode(Sha256::digest(b""));
        let empty_item = TransferFileItem {
            file_id: "file-empty-0".to_string(),
            name: "empty.txt".to_string(),
            size: 0,
            mime_type: "text/plain".to_string(),
            path: None,
            relative_path: None,
            is_directory: false,
            sha256_checksum: None,
            is_verified: false,
            bytes_transferred: 0,
            status: TransferStatus::Transferring,
        };
        receiver
            .prepare_file_reception("tx-empty-1", &empty_item)
            .await
            .unwrap();
        // Extra byte into a 0-byte file must fail
        assert!(receiver
            .write_chunk(&empty_item.file_id, 0, b"x")
            .await
            .is_err());
        let finalized_empty = receiver
            .finalize_file_reception(&empty_item.file_id, &empty_hash)
            .await
            .unwrap();
        assert_eq!(std::fs::metadata(&finalized_empty).unwrap().len(), 0);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[tokio::test]
    async fn rejects_truncated_tampered_and_out_of_order_chunks() {
        let dir = std::env::temp_dir().join(format!("beamdrop_rx_sec_{}", uuid::Uuid::new_v4()));
        set_download_directory(dir.clone()).unwrap();
        let receiver = make_receiver();

        // Reject truncated file even if hash matches truncated bytes
        let trunc_item = TransferFileItem {
            file_id: "file-trunc".to_string(),
            name: "archive.tar".to_string(),
            size: 1024,
            mime_type: "application/x-tar".to_string(),
            path: None,
            relative_path: None,
            is_directory: false,
            sha256_checksum: None,
            is_verified: false,
            bytes_transferred: 0,
            status: TransferStatus::Transferring,
        };
        receiver
            .prepare_file_reception("tx-trunc", &trunc_item)
            .await
            .unwrap();
        receiver
            .write_chunk(&trunc_item.file_id, 0, b"partial-only")
            .await
            .unwrap();
        // Out-of-order offset must fail
        assert!(receiver
            .write_chunk(&trunc_item.file_id, 500, b"bad-offset")
            .await
            .is_err());

        let trunc_hash = hex::encode(Sha256::digest(b"partial-only"));
        let res = receiver
            .finalize_file_reception(&trunc_item.file_id, &trunc_hash)
            .await;
        assert!(res.is_err());
        assert!(!dir.join("archive.tar").exists());

        // Reject corrupted checksum and clean .part file
        let bad_item = TransferFileItem {
            file_id: "file-tamper".to_string(),
            name: "secret.dat".to_string(),
            size: 10,
            mime_type: "application/octet-stream".to_string(),
            path: None,
            relative_path: None,
            is_directory: false,
            sha256_checksum: None,
            is_verified: false,
            bytes_transferred: 0,
            status: TransferStatus::Transferring,
        };
        receiver
            .prepare_file_reception("tx-tamper", &bad_item)
            .await
            .unwrap();
        receiver
            .write_chunk(&bad_item.file_id, 0, b"0123456789")
            .await
            .unwrap();
        let bad_res = receiver
            .finalize_file_reception(
                &bad_item.file_id,
                "0000000000000000000000000000000000000000000000000000000000000000",
            )
            .await;
        assert!(bad_res.is_err());
        assert!(!dir.join("secret.dat").exists());

        // Confirm 64-bit multi-GB arithmetic does not overflow at > 4 GB boundaries
        let four_gb = 4u64 * 1024 * 1024 * 1024 + 512;
        assert_eq!(
            checked_next_offset(four_gb, 65536).unwrap(),
            four_gb + 65536
        );

        let _ = std::fs::remove_dir_all(&dir);
    }
}
