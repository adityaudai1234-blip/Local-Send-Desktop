use beamdrop_lib::audit::{SecurityAuditLogger, SecurityRepository};
use beamdrop_lib::diagnostics::{DiagnosticsLogger, LogLevel};
use beamdrop_lib::file_system::storage::{
    expand_tilde_path, resolve_home_dir, set_download_directory,
};
use beamdrop_lib::filesystem_security::{
    resolve_safe_destination, sanitize_untrusted_filename, sanitize_untrusted_relative_path,
};
use beamdrop_lib::history::filters::HistoryFilterOptions;
use beamdrop_lib::history::repository::HistoryRepository;
use beamdrop_lib::io_optimizer::{checked_next_offset, ChunkBufferPool};
use beamdrop_lib::models::{DeviceType, LocalDeviceInfo, Platform};
use beamdrop_lib::pairing::{HandshakeManager, PairingSession};
use beamdrop_lib::security::{
    check_pinned_identity, CipherSuite, EphemeralKeyExchange, IdentityManager, IdentityPinOutcome,
    KeyManager, PairingReplayGuard, ReplayProtector, SecureSessionManager,
};
use beamdrop_lib::throughput_monitor::ThroughputMonitor;
use beamdrop_lib::transfers::metadata::{
    TransferDirection, TransferFileItem, TransferSession, TransferStatus,
};
use beamdrop_lib::transfers::priority::TransferPriority;
use beamdrop_lib::transfers::receiver::FileReceiver;
use chrono::Utc;
use sha2::{Digest, Sha256};
use std::sync::Arc;
use uuid::Uuid;

#[test]
fn pairing_session_prevents_replay_and_verifies_key_pinning() {
    let sec_repo = Arc::new(SecurityRepository::new_in_memory().unwrap());
    let local_identity = IdentityManager::new("dev-local-1".to_string(), Arc::clone(&sec_repo));
    let pub_id = local_identity.get_public_identity();
    let key_manager = KeyManager::new();

    let local_device = LocalDeviceInfo {
        id: pub_id.device_id,
        name: "Studio Mac".to_string(),
        device_model: "MacBook Pro".to_string(),
        platform: Platform::MacOS,
        device_type: DeviceType::Desktop,
        version: "1.0.0".to_string(),
        protocol_version: "1.0".to_string(),
        port: 53317,
        ip_addresses: vec!["192.168.1.10".to_string()],
        is_discoverable: true,
    };

    let handshake = HandshakeManager::new();
    let session = PairingSession::new(&local_device, &key_manager);
    let session_id = session.session_id.clone();
    handshake.set_session(session);

    let first = handshake.handle_incoming_request(
        &session_id,
        "peer-android-1".to_string(),
        "Pixel 9".to_string(),
        Platform::Android,
        "Pixel 9".to_string(),
        "192.168.1.42".to_string(),
        53317,
        "peer_pub_key_abc".to_string(),
        "11:22:33:44".to_string(),
        1,
        None,
    );
    assert!(first.is_ok());

    // Simulate consuming token on pairing acceptance and verifying replay rejection
    let guard = PairingReplayGuard::new();
    assert!(!guard.is_consumed(&session_id));
    guard.mark_consumed(&session_id);
    assert!(guard.is_consumed(&session_id));

    // Identity pinning must reject key replacement
    let pin_match = check_pinned_identity(
        "peer-android-1",
        "peer_pub_key_abc",
        "11:22:33:44",
        false,
        Some("peer_pub_key_abc"),
        Some("11:22:33:44"),
        Some("verified"),
    );
    assert_eq!(pin_match, IdentityPinOutcome::TrustedMatch);

    let pin_changed = check_pinned_identity(
        "peer-android-1",
        "peer_pub_key_evil",
        "AA:BB:CC:DD",
        false,
        Some("peer_pub_key_abc"),
        Some("11:22:33:44"),
        Some("verified"),
    );
    assert!(matches!(
        pin_changed,
        IdentityPinOutcome::IdentityChanged { .. }
    ));
}

#[test]
fn encrypted_channel_enforces_aead_confidentiality_and_replay_window() {
    let sec_repo = Arc::new(SecurityRepository::new_in_memory().unwrap());
    let audit = Arc::new(SecurityAuditLogger::new(Arc::clone(&sec_repo)));
    let alice_manager = SecureSessionManager::new(Arc::clone(&audit));
    let bob_manager = SecureSessionManager::new(audit);

    let alice_kex = EphemeralKeyExchange::generate();
    let bob_kex = EphemeralKeyExchange::generate();
    let alice_keys = alice_kex
        .derive_keys(&bob_kex.public_key_bytes, "sess-test-1", true)
        .unwrap();
    let bob_keys = bob_kex
        .derive_keys(&alice_kex.public_key_bytes, "sess-test-1", false)
        .unwrap();

    assert_eq!(alice_keys.control_tx_key, bob_keys.control_rx_key);
    assert_eq!(alice_keys.control_rx_key, bob_keys.control_tx_key);
    assert_eq!(alice_keys.sas_code, bob_keys.sas_code);

    let shared_secret = b"beamdrop-shared-ecdh-session-key";
    alice_manager
        .establish_session(
            "sess-test-1".to_string(),
            "peer-bob".to_string(),
            Some("Peer Bob"),
            "AA:BB".to_string(),
            shared_secret,
            true,
            CipherSuite::ChaCha20Poly1305,
            None,
        )
        .unwrap();

    bob_manager
        .establish_session(
            "sess-test-1".to_string(),
            "peer-alice".to_string(),
            Some("Peer Alice"),
            "CC:DD".to_string(),
            shared_secret,
            false,
            CipherSuite::ChaCha20Poly1305,
            None,
        )
        .unwrap();

    let plaintext = br#"{"type":"TransferRequest","bytes":1024}"#;
    let envelope = alice_manager
        .encrypt_control_for_peer("peer-bob", plaintext)
        .unwrap();
    let decrypted = bob_manager
        .decrypt_control_from_peer("peer-alice", &envelope, None)
        .unwrap();
    assert_eq!(decrypted, plaintext);

    // Replayed sequence number must fail
    let replay = bob_manager.decrypt_control_from_peer("peer-alice", &envelope, None);
    assert!(replay.is_err());

    // Monotonic sequence & duplicate messageId anti-replay checks
    let now = Utc::now().timestamp_millis();
    let mut win = ReplayProtector::new("sess-test-1".to_string(), now + 60_000);
    assert!(win
        .validate_incoming_at("sess-test-1", "msg-1", 1, now, now)
        .is_ok());
    assert!(win
        .validate_incoming_at("sess-test-1", "msg-2", 2, now, now)
        .is_ok());
    assert!(win
        .validate_incoming_at("sess-test-1", "msg-3", 2, now, now)
        .is_err());
    assert!(win
        .validate_incoming_at("sess-test-1", "msg-1", 3, now, now)
        .is_err());
}

#[test]
fn filesystem_security_blocks_traversal_reserved_names_and_symlink_escapes() {
    let root = std::env::temp_dir().join(format!("beamdrop_fs_sec_{}", Uuid::new_v4()));
    let outside = std::env::temp_dir().join(format!("beamdrop_outside_{}", Uuid::new_v4()));
    std::fs::create_dir_all(&root).unwrap();
    std::fs::create_dir_all(&outside).unwrap();

    // Path traversal, control chars, and Windows reserved device names blocked
    assert!(sanitize_untrusted_relative_path("../etc/passwd").is_err());
    assert!(sanitize_untrusted_relative_path("..\\etc\\passwd").is_err());
    assert!(sanitize_untrusted_relative_path("folder/../../secret.key").is_err());
    assert!(sanitize_untrusted_filename("bad\0name.txt").is_err());
    assert!(sanitize_untrusted_filename("bad\nname.txt").is_err());
    for reserved in [
        "CON", "con", "Con", "CON.txt", "CON .txt", "CON.", "NUL", "NUL.log", "PRN", "AUX", "COM1",
        "COM9", "LPT1", "LPT9", "COM1.txt", "LPT9.log",
    ] {
        assert!(
            sanitize_untrusted_filename(reserved).is_err(),
            "expected '{}' to be rejected",
            reserved
        );
    }
    assert!(sanitize_untrusted_relative_path("nested/CON.txt").is_err());

    // Legitimate and Unicode filenames remain accepted
    assert_eq!(
        sanitize_untrusted_filename("console.txt").unwrap(),
        "console.txt"
    );
    assert_eq!(
        sanitize_untrusted_filename("com10.txt").unwrap(),
        "com10.txt"
    );
    assert_eq!(
        sanitize_untrusted_filename("東京_写真.png").unwrap(),
        "東京_写真.png"
    );

    // Safe nested relative path allowed & created
    let safe_path = resolve_safe_destination(
        &root,
        "photo.png",
        Some("Vacation 2026/Tokyo/photo.png"),
        false,
    )
    .unwrap();
    assert!(safe_path.starts_with(&root));

    // Symlink escape inside download folder must be rejected
    #[cfg(unix)]
    {
        let link_path = root.join("escape_link");
        std::os::unix::fs::symlink(&outside, &link_path).unwrap();
        let escaped =
            resolve_safe_destination(&root, "pwn.txt", Some("escape_link/pwn.txt"), false);
        assert!(escaped.is_err());
    }

    let _ = std::fs::remove_dir_all(&root);
    let _ = std::fs::remove_dir_all(&outside);
}

#[tokio::test]
async fn transfer_receiver_rejects_truncation_tamper_and_validates_64bit_streaming() {
    let dir = std::env::temp_dir().join(format!("beamdrop_tx_int_{}", Uuid::new_v4()));
    set_download_directory(dir.clone()).unwrap();

    let receiver = FileReceiver::new(
        Arc::new(ChunkBufferPool::new()),
        Arc::new(ThroughputMonitor::new(64 * 1024)),
    );

    // 1. Valid multi-chunk transfer
    let data = vec![0x5Au8; 128 * 1024];
    let sha = hex::encode(Sha256::digest(&data));
    let item = TransferFileItem {
        file_id: "f-int-1".to_string(),
        name: "firmware.img".to_string(),
        size: data.len() as u64,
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
        .prepare_file_reception("tx-int-1", &item)
        .await
        .unwrap();
    let mut off = 0u64;
    for chunk in data.chunks(16384) {
        off = receiver
            .write_chunk(&item.file_id, off, chunk)
            .await
            .unwrap();
    }
    let final_path = receiver
        .finalize_file_reception(&item.file_id, &sha)
        .await
        .unwrap();
    assert!(final_path.exists());
    assert_eq!(
        std::fs::metadata(&final_path).unwrap().len(),
        data.len() as u64
    );

    // 2. Truncated reception must fail even if sender checksum matches truncated data
    let trunc_item = TransferFileItem {
        file_id: "f-int-trunc".to_string(),
        name: "truncated.bin".to_string(),
        size: 5000,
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
        .prepare_file_reception("tx-int-2", &trunc_item)
        .await
        .unwrap();
    receiver
        .write_chunk(&trunc_item.file_id, 0, b"abc")
        .await
        .unwrap();
    let fake_hash = hex::encode(Sha256::digest(b"abc"));
    assert!(receiver
        .finalize_file_reception(&trunc_item.file_id, &fake_hash)
        .await
        .is_err());

    // 3. Large >4GB 64-bit offset arithmetic without overflow
    let offset_6gb = 6u64 * 1024 * 1024 * 1024;
    assert_eq!(
        checked_next_offset(offset_6gb, 1024 * 1024).unwrap(),
        offset_6gb + 1024 * 1024
    );

    let _ = std::fs::remove_dir_all(&dir);
}

#[test]
fn diagnostics_logger_and_sqlite_history_persist_and_redact_safely() {
    let diag = DiagnosticsLogger::new(None);
    diag.log(
        LogLevel::INFO,
        "auth",
        "Token check token=my_ultra_secret_token_value",
        Some("privateKey=001122334455"),
    );
    let logs = diag.get_logs(None, 10);
    assert_eq!(logs.len(), 1);
    assert!(!logs[0].message.contains("my_ultra_secret_token_value"));
    assert!(!logs[0]
        .context
        .as_deref()
        .unwrap_or("")
        .contains("001122334455"));

    let repo = HistoryRepository::new_in_memory().unwrap();
    let sess = TransferSession {
        transfer_id: "tx-p9-1".to_string(),
        direction: TransferDirection::Outgoing,
        sender_device_id: "local".to_string(),
        sender_device_name: "Local".to_string(),
        sender_platform: "linux".to_string(),
        recipient_device_id: "peer".to_string(),
        recipient_device_name: "Peer".to_string(),
        recipient_ip: "192.168.1.25".to_string(),
        recipient_port: 53317,
        files: vec![],
        total_bytes: 512,
        bytes_transferred: 512,
        speed_bytes_per_sec: 1000,
        estimated_seconds_remaining: None,
        status: TransferStatus::Completed,
        priority: TransferPriority::High,
        is_folder: false,
        root_folder_name: Some("test.txt".to_string()),
        error_message: None,
        started_at: 1000,
        completed_at: Some(2000),
        destination_directory: None,
    };
    repo.save_session(&sess).unwrap();
    assert_eq!(
        repo.query_history(&HistoryFilterOptions::default())
            .unwrap()
            .len(),
        1
    );

    if resolve_home_dir().is_some() {
        assert!(!expand_tilde_path("~/Downloads/BeamDrop")
            .to_string_lossy()
            .starts_with('~'));
    }
}
