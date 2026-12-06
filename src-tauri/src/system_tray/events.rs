use tauri::{AppHandle, Emitter, Manager};

use super::update_tray_status;
use crate::services::AppState;

pub fn focus_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
    let state = app.state::<AppState>();
    state.transfer_manager.background.set_minimized(false);
    let _ = app.emit(
        "application_visibility_changed",
        serde_json::json!({ "visible": true, "minimizedToTray": false }),
    );
    update_tray_status(app);
}

pub fn handle_tray_menu_event(app: &AppHandle, id: &str) {
    let _ = app.emit(
        "tray_action",
        serde_json::json!({ "action": id, "timestamp": chrono::Utc::now().timestamp_millis() }),
    );

    match id {
        "tray_open" => {
            focus_main_window(app);
        }
        "tray_network_status" | "tray_devices" => {
            focus_main_window(app);
            let _ = app.emit("navigate-tab", "devices");
        }
        "tray_transfers" | "tray_active_transfers" => {
            focus_main_window(app);
            let _ = app.emit("navigate-tab", "transfers");
        }
        "tray_send_files" => {
            focus_main_window(app);
            let _ = app.emit("navigate-tab", "dashboard");
            let _ = app.emit("tray_action", serde_json::json!({ "action": "send_files" }));
        }
        "tray_send_folder" => {
            focus_main_window(app);
            let _ = app.emit("navigate-tab", "dashboard");
            let _ = app.emit(
                "tray_action",
                serde_json::json!({ "action": "send_folder" }),
            );
        }
        "tray_pause_all" => {
            let state = app.state::<AppState>();
            state.transfer_manager.pause_all_transfers();
            update_tray_status(app);
        }
        "tray_resume_all" => {
            let state = app.state::<AppState>();
            state.transfer_manager.resume_all_transfers();
            update_tray_status(app);
        }
        "tray_settings" => {
            focus_main_window(app);
            let _ = app.emit("navigate-tab", "settings");
        }
        "tray_quit" => {
            let state = app.state::<AppState>();
            // Safely pause active transfers, stop background tasks, and flush metadata before exiting
            state.transfer_manager.prepare_safe_shutdown();
            state.connection_manager.request_shutdown();
            state
                .discovery_manager
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .shutdown_sync();
            app.exit(0);
        }
        _ => {}
    }
}
