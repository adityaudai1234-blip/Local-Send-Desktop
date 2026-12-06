pub mod adaptive_chunking;
pub mod audit;
pub mod commands;
pub mod diagnostics;
pub mod discovery;
pub mod file_system;
pub mod filesystem_security;
pub mod folders;
pub mod history;
pub mod io_optimizer;
pub mod models;
pub mod network_optimizer;
pub mod networking;
pub mod notifications;
pub mod pairing;
pub mod performance;
pub mod preferences;
pub mod privacy;
pub mod protocol;
pub mod security;
pub mod services;
pub mod system_tray;
pub mod throughput_monitor;
pub mod transfer_optimizer;
pub mod transfer_scheduler;
pub mod transfers;
pub mod trusted_devices;
pub mod updater;

use commands::*;
use services::AppState;
use tauri::{Emitter, Manager};
use transfers::recovery::RecoveryManager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app_state = AppState::new();

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let handle = app.handle().clone();
            let state = app.state::<AppState>();
            let local = state.get_local_device();
            let trusted_mgr = state.trusted_devices_manager.clone();
            let conn_mgr = state.connection_manager.clone();
            let diagnostics = state.diagnostics.clone();
            let startup_handle = handle.clone();

            tauri::async_runtime::spawn(async move {
                if let Err(err) = conn_mgr
                    .start(local, trusted_mgr, Some(startup_handle))
                    .await
                {
                    diagnostics.log(
                        crate::diagnostics::LogLevel::ERROR,
                        "networking",
                        "Failed to start connection manager background tasks",
                        Some(&err),
                    );
                }
            });

            state.transfer_manager.set_app_handle(handle.clone());

            // Clean up expired `.part` files on startup
            let _ = RecoveryManager::cleanup_expired_part_files();

            // Initialize desktop system tray (gracefully ignored in headless environments)
            let _ = system_tray::setup_system_tray(&handle);

            // Respect launch_minimized preference if enabled
            let prefs = state.preferences_manager.get_preferences();
            if prefs.launch_minimized && prefs.show_tray_icon {
                if let Some(win) = handle.get_webview_window("main") {
                    let _ = win.hide();
                    state.transfer_manager.background.set_minimized(true);
                    let _ = handle.emit(
                        "application_visibility_changed",
                        serde_json::json!({ "visible": false, "minimizedToTray": true }),
                    );
                }
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            let app = window.app_handle();
            match event {
                tauri::WindowEvent::CloseRequested { api, .. } => {
                    let state = app.state::<AppState>();
                    let prefs = state.preferences_manager.get_preferences();
                    if prefs.minimize_to_tray_on_close && prefs.show_tray_icon {
                        api.prevent_close();
                        let _ = window.hide();
                        state.transfer_manager.background.set_minimized(true);
                        let _ = app.emit(
                            "application_visibility_changed",
                            serde_json::json!({ "visible": false, "minimizedToTray": true }),
                        );
                        state.notification_manager.send_categorized_notification(
                            Some(app),
                            "tray_minimized_notice",
                            "info",
                            "BeamDrop Still Running",
                            "Minimized to system tray. Active transfers continue in the background.",
                            "info",
                            None,
                            None,
                            None,
                        );
                        system_tray::update_tray_status(app);
                    } else {
                        state.transfer_manager.prepare_safe_shutdown();
                        state.connection_manager.request_shutdown();
                        state
                            .discovery_manager
                            .lock()
                            .unwrap_or_else(|e| e.into_inner())
                            .shutdown_sync();
                    }
                }
                tauri::WindowEvent::Resized(_) if window.is_minimized().unwrap_or(false) => {
                    let state = app.state::<AppState>();
                    let prefs = state.preferences_manager.get_preferences();
                    if prefs.minimize_to_tray_on_minimize && prefs.show_tray_icon {
                        let _ = window.hide();
                        state.transfer_manager.background.set_minimized(true);
                        let _ = app.emit(
                            "application_visibility_changed",
                            serde_json::json!({ "visible": false, "minimizedToTray": true }),
                        );
                        system_tray::update_tray_status(app);
                    }
                }
                _ => {}
            }
        })
        .manage(app_state)
        .invoke_handler(tauri::generate_handler![
            get_local_device_info,
            update_device_name,
            start_device_discovery,
            stop_device_discovery,
            get_discovered_devices,
            refresh_devices,
            get_network_interfaces,
            ping_device_ip,
            create_pairing_session,
            cancel_pairing_session,
            get_pairing_session,
            submit_pairing_request,
            accept_pairing_request,
            reject_pairing_request,
            get_pending_pairing_requests,
            get_trusted_devices,
            remove_trusted_device,
            rename_trusted_device,
            reconnect_trusted_device,
            start_network_service,
            stop_network_service,
            connect_to_device,
            disconnect_from_device,
            get_active_connections,
            get_connection_status,
            send_device_message,
            reconnect_device,
            get_network_information,
            get_network_statistics,
            select_files,
            get_selected_files,
            remove_selected_file,
            clear_selected_files,
            get_download_directory,
            set_download_directory,
            open_received_file_location,
            open_received_file,
            reveal_received_file,
            copy_file_path,
            start_file_transfer,
            accept_transfer,
            reject_transfer,
            pause_transfer,
            resume_transfer,
            cancel_transfer,
            cancel_transfer_batch,
            pause_all_transfers,
            resume_all_transfers,
            get_active_transfers,
            get_transfer_details,
            get_transfer_queue,
            change_transfer_priority,
            retry_transfer,
            remove_transfer,
            get_background_transfer_status,
            get_recoverable_transfers,
            recover_transfer,
            select_folder,
            scan_folder,
            get_folder_metadata,
            get_selected_folders,
            remove_selected_folder,
            clear_selected_folders,
            start_folder_transfer,
            get_transfer_history,
            search_transfer_history,
            filter_transfer_history,
            delete_history_entry,
            clear_transfer_history,
            get_transfer_statistics,
            set_notifications_enabled,
            get_notifications_enabled,
            // Phase 6 Security, Encryption, Privacy & Audit Commands
            get_security_status,
            get_device_identity,
            get_device_fingerprint,
            verify_device_identity,
            revoke_device,
            rotate_device_keys,
            get_trusted_device_security,
            get_active_secure_sessions,
            get_security_settings,
            update_security_settings,
            get_security_audit_log,
            search_security_events,
            clear_security_audit_log,
            get_secure_storage_status,
            run_security_self_test,
            // Phase 7 Performance, Chunking, Throughput & Optimization Commands
            get_transfer_performance_metrics,
            get_network_throughput,
            get_disk_throughput,
            get_transfer_speed_details,
            get_transfer_optimization_settings,
            update_transfer_optimization_settings,
            get_transfer_queue_metrics,
            get_transfer_resource_usage,
            get_transfer_recovery_status,
            optimize_transfer_queue,
            // Phase 8 Desktop Integration, Tray, Preferences, Onboarding & Accessibility Commands
            get_application_preferences,
            update_application_preferences,
            get_notification_settings,
            update_notification_settings,
            get_tray_status,
            show_main_window,
            hide_main_window,
            minimize_to_tray,
            restore_from_tray,
            get_application_status,
            get_onboarding_status,
            update_onboarding_status,
            reset_onboarding,
            get_system_integration_status,
            open_application_settings,
            get_accessibility_settings,
            update_accessibility_settings,
            inspect_file_info,
            // Phase 9 Diagnostics, Structured Logging & Production Monitoring Commands
            get_application_logs,
            set_log_level,
            clear_application_logs,
            export_diagnostics_bundle,
            // Phase 10 Release Metadata, About & Signed Auto-Updater Commands
            get_about_metadata,
            get_update_settings,
            update_update_settings,
            check_for_updates,
            dismiss_release_notes,
        ])
        .run(tauri::generate_context!())
        .expect("error while running BeamDrop tauri application");
}
