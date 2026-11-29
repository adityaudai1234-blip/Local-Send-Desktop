use tauri::{AppHandle, Emitter, Manager, State};

use crate::diagnostics::{ApplicationLogEntry, DiagnosticsExportBundle, DiagnosticsSummary, LogLevel};
use crate::file_system::preview::{inspect_file_metadata, FilePreviewMetadata};
use crate::networking::connection::ConnectionState;
use crate::preferences::{
    AccessibilitySettings, ApplicationPreferences, ApplicationStatus, NotificationSettings,
    OnboardingStatus, SystemIntegrationStatus, TrayStatus,
};
use crate::services::AppState;
use crate::system_tray;
use crate::updater::{AboutMetadata, UpdateCheckResult, UpdatePreferences};

#[tauri::command]
pub async fn get_application_preferences(
    state: State<'_, AppState>,
) -> Result<ApplicationPreferences, String> {
    Ok(state.preferences_manager.get_preferences())
}

#[tauri::command]
pub async fn update_application_preferences(
    preferences: ApplicationPreferences,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<ApplicationPreferences, String> {
    let saved = state.preferences_manager.update_preferences(preferences)?;
    system_tray::update_tray_status(&app);
    let _ = app.emit("preference_updated", &saved);
    Ok(saved)
}

#[tauri::command]
pub async fn get_notification_settings(
    state: State<'_, AppState>,
) -> Result<NotificationSettings, String> {
    Ok(state.preferences_manager.get_notification_settings())
}

#[tauri::command]
pub async fn update_notification_settings(
    settings: NotificationSettings,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<NotificationSettings, String> {
    let saved = state
        .preferences_manager
        .update_notification_settings(settings)?;
    state.notification_manager.set_settings(saved.clone());
    let _ = app.emit("preference_updated", &saved);
    Ok(saved)
}

#[tauri::command]
pub async fn get_tray_status(app: AppHandle) -> Result<TrayStatus, String> {
    Ok(system_tray::build_tray_status(&app))
}

#[tauri::command]
pub async fn show_main_window(app: AppHandle) -> Result<bool, String> {
    system_tray::events::focus_main_window(&app);
    Ok(true)
}

#[tauri::command]
pub async fn hide_main_window(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<bool, String> {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }
    state.transfer_manager.background.set_minimized(true);
    let _ = app.emit(
        "application_visibility_changed",
        serde_json::json!({ "visible": false, "minimizedToTray": true }),
    );
    system_tray::update_tray_status(&app);
    Ok(true)
}

#[tauri::command]
pub async fn minimize_to_tray(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<bool, String> {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }
    state.transfer_manager.background.set_minimized(true);
    let _ = app.emit(
        "application_visibility_changed",
        serde_json::json!({ "visible": false, "minimizedToTray": true }),
    );
    system_tray::update_tray_status(&app);
    Ok(true)
}

#[tauri::command]
pub async fn restore_from_tray(app: AppHandle) -> Result<bool, String> {
    system_tray::events::focus_main_window(&app);
    Ok(true)
}

#[tauri::command]
pub async fn get_application_status(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<ApplicationStatus, String> {
    let local = state.get_local_device();
    let bg = state.transfer_manager.get_background_transfer_status();
    let network_running = state.connection_manager.is_service_running();
    let connected_peers = state
        .connection_manager
        .get_connections()
        .into_iter()
        .filter(|c| matches!(c.state, ConnectionState::Connected))
        .count();
    let discovery_active = state
        .discovery_manager
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .current_state(&local)
        .is_active;

    let window_visible = app
        .get_webview_window("main")
        .and_then(|w| w.is_visible().ok())
        .unwrap_or(!state.transfer_manager.background.is_minimized());

    Ok(ApplicationStatus {
        version: local.version,
        protocol_version: local.protocol_version,
        platform: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        window_visible,
        minimized_to_tray: state.transfer_manager.background.is_minimized(),
        background_transfers_running: bg.active_transfers_count > 0,
        active_transfers_count: bg.active_transfers_count,
        network_service_running: network_running,
        discovery_active,
        connected_peers_count: connected_peers,
    })
}

#[tauri::command]
pub async fn get_onboarding_status(
    state: State<'_, AppState>,
) -> Result<OnboardingStatus, String> {
    Ok(state.preferences_manager.get_onboarding_status())
}

#[tauri::command]
pub async fn update_onboarding_status(
    status: OnboardingStatus,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<OnboardingStatus, String> {
    let saved = state.preferences_manager.update_onboarding_status(status)?;
    if saved.completed || saved.skipped {
        let _ = app.emit("onboarding_completed", &saved);
    }
    Ok(saved)
}

#[tauri::command]
pub async fn reset_onboarding(
    state: State<'_, AppState>,
) -> Result<OnboardingStatus, String> {
    state.preferences_manager.reset_onboarding()
}

#[tauri::command]
pub async fn get_system_integration_status(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<SystemIntegrationStatus, String> {
    let prefs = state.preferences_manager.get_preferences();
    let tray_active = app.tray_by_id("beamdrop-tray").is_some() && prefs.show_tray_icon;

    Ok(SystemIntegrationStatus {
        platform: std::env::consts::OS.to_string(),
        native_dialogs_supported: true,
        native_notifications_supported: true,
        system_tray_supported: cfg!(any(
            target_os = "windows",
            target_os = "macos",
            target_os = "linux"
        )),
        reveal_in_file_manager_supported: true,
        clipboard_supported: true,
        tray_active,
        minimized_to_tray: state.transfer_manager.background.is_minimized(),
    })
}

#[tauri::command]
pub async fn open_application_settings(app: AppHandle) -> Result<bool, String> {
    system_tray::events::focus_main_window(&app);
    let _ = app.emit("navigate-tab", "settings");
    Ok(true)
}

#[tauri::command]
pub async fn get_accessibility_settings(
    state: State<'_, AppState>,
) -> Result<AccessibilitySettings, String> {
    Ok(state.preferences_manager.get_accessibility_settings())
}

#[tauri::command]
pub async fn update_accessibility_settings(
    settings: AccessibilitySettings,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<AccessibilitySettings, String> {
    let saved = state
        .preferences_manager
        .update_accessibility_settings(settings)?;
    let _ = app.emit("preference_updated", &saved);
    Ok(saved)
}

#[tauri::command]
pub async fn inspect_file_info(path: String) -> Result<FilePreviewMetadata, String> {
    inspect_file_metadata(&path)
}

#[tauri::command]
pub async fn get_application_logs(
    level_filter: Option<String>,
    limit: Option<usize>,
    state: State<'_, AppState>,
) -> Result<Vec<ApplicationLogEntry>, String> {
    let filter = level_filter
        .as_deref()
        .filter(|s| !s.is_empty() && *s != "ALL")
        .map(LogLevel::from_str_lossy);
    Ok(state.diagnostics.get_logs(filter, limit.unwrap_or(200)))
}

#[tauri::command]
pub async fn set_log_level(
    level: String,
    state: State<'_, AppState>,
) -> Result<String, String> {
    let parsed = LogLevel::from_str_lossy(&level);
    state.diagnostics.set_level(parsed);
    Ok(parsed.as_str().to_string())
}

#[tauri::command]
pub async fn clear_application_logs(
    state: State<'_, AppState>,
) -> Result<usize, String> {
    Ok(state.diagnostics.clear_logs())
}

#[tauri::command]
pub async fn export_diagnostics_bundle(
    state: State<'_, AppState>,
) -> Result<DiagnosticsExportBundle, String> {
    let local = state.get_local_device();
    let (log_file_path, log_file_bytes) = state.diagnostics.active_log_file_info();
    let active_connections = state
        .connection_manager
        .get_connections()
        .into_iter()
        .filter(|c| matches!(c.state, ConnectionState::Connected))
        .count();
    let active_transfers = state.transfer_manager.get_background_transfer_status().active_transfers_count;
    let trusted_devices_count = match state.trusted_devices_manager.get_trusted_devices() {
        Ok(devices) => devices.len(),
        Err(err) => {
            state.diagnostics.log(
                LogLevel::WARN,
                "diagnostics",
                "Failed to query trusted devices for diagnostics bundle",
                Some(&err),
            );
            return Err(format!("Failed to query trusted devices: {}", err));
        }
    };
    let strict_identity_pinning = state.privacy_manager.get_settings().strict_identity_pinning;
    let discovery_active = state
        .discovery_manager
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .current_state(&local)
        .is_active;

    let now = chrono::Utc::now().timestamp_millis();
    let summary = DiagnosticsSummary {
        app_version: local.version,
        protocol_version: local.protocol_version,
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        log_level: state.diagnostics.get_level(),
        log_file_path,
        log_file_bytes,
        buffered_entries: state.diagnostics.buffered_count(),
        active_connections,
        active_transfers,
        trusted_devices_count,
        strict_identity_pinning,
        discovery_active,
        generated_at: now,
    };

    let recent_logs = state.diagnostics.get_logs(None, 250);

    Ok(DiagnosticsExportBundle {
        summary,
        recent_logs,
        exported_at: now,
        sanitized: true,
    })
}

#[tauri::command]
pub async fn get_about_metadata(
    state: State<'_, AppState>,
) -> Result<AboutMetadata, String> {
    let local = state.get_local_device();
    Ok(state
        .updater_manager
        .build_about_metadata(&local.version, &local.protocol_version))
}

#[tauri::command]
pub async fn get_update_settings(
    state: State<'_, AppState>,
) -> Result<UpdatePreferences, String> {
    Ok(state.updater_manager.get_preferences())
}

#[tauri::command]
pub async fn update_update_settings(
    settings: UpdatePreferences,
    state: State<'_, AppState>,
) -> Result<UpdatePreferences, String> {
    state.updater_manager.update_preferences(settings)
}

#[tauri::command]
pub async fn check_for_updates(
    state: State<'_, AppState>,
) -> Result<UpdateCheckResult, String> {
    let local = state.get_local_device();
    Ok(state.updater_manager.check_for_updates(&local.version))
}

#[tauri::command]
pub async fn dismiss_release_notes(
    version: String,
    state: State<'_, AppState>,
) -> Result<UpdatePreferences, String> {
    state.updater_manager.dismiss_release_notes(&version)
}
