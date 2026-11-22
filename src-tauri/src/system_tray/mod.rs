pub mod events;
pub mod menu;

use serde::{Deserialize, Serialize};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager};

use crate::networking::connection::ConnectionState;
use crate::preferences::TrayStatus;
use crate::services::AppState;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackgroundTransferStatus {
    pub active_transfers_count: usize,
    pub paused_transfers_count: usize,
    pub total_transfer_speed_bps: u64,
    pub active_transfer_names: Vec<String>,
    pub is_background_active: bool,
}

pub fn build_tray_status(app: &AppHandle) -> TrayStatus {
    let state = app.state::<AppState>();
    let prefs = state.preferences_manager.get_preferences();
    let bg = state.transfer_manager.get_background_transfer_status();
    let network_active = state.connection_manager.is_service_running();
    let connected_peers = state
        .connection_manager
        .get_connections()
        .into_iter()
        .filter(|c| matches!(c.state, ConnectionState::Connected))
        .count();
    let is_hidden = state.transfer_manager.background.is_minimized();

    let tooltip = if bg.active_transfers_count > 0 {
        format!(
            "BeamDrop — {} active transfer(s) · {} connected peer(s)",
            bg.active_transfers_count, connected_peers
        )
    } else if network_active {
        format!("BeamDrop — Ready ({} peer(s) connected)", connected_peers)
    } else {
        "BeamDrop — Network Service Paused".to_string()
    };

    TrayStatus {
        visible: prefs.show_tray_icon,
        active_transfers_count: bg.active_transfers_count,
        paused_transfers_count: bg.paused_transfers_count,
        connected_devices_count: connected_peers,
        network_active,
        is_window_hidden: is_hidden,
        tooltip,
    }
}

pub fn update_tray_status(app: &AppHandle) {
    let status = build_tray_status(app);
    if let Some(tray) = app.tray_by_id("beamdrop-tray") {
        let _ = tray.set_visible(status.visible);
        let _ = tray.set_tooltip(Some(status.tooltip.clone()));
        if let Ok(updated_menu) = menu::build_tray_menu(
            app,
            status.active_transfers_count,
            status.paused_transfers_count,
            status.network_active,
            status.connected_devices_count,
        ) {
            let _ = tray.set_menu(Some(updated_menu));
        }
    }
    let _ = app.emit("system_status_changed", &status);
}

pub fn setup_system_tray(app: &AppHandle) -> tauri::Result<()> {
    let status = build_tray_status(app);
    let menu = menu::build_tray_menu(
        app,
        status.active_transfers_count,
        status.paused_transfers_count,
        status.network_active,
        status.connected_devices_count,
    )?;

    let mut builder = TrayIconBuilder::with_id("beamdrop-tray")
        .menu(&menu)
        .tooltip(&status.tooltip)
        .on_menu_event(|app, event| {
            events::handle_tray_menu_event(app, event.id.as_ref());
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                events::focus_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }

    let tray = builder.build(app)?;
    let _ = tray.set_visible(status.visible);
    Ok(())
}
