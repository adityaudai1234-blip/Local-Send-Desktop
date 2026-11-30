use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::AppHandle;

pub fn build_tray_menu(
    app: &AppHandle,
    active_count: usize,
    paused_count: usize,
    network_active: bool,
    connected_peers: usize,
) -> tauri::Result<Menu<tauri::Wry>> {
    let network_label = if network_active {
        format!("Network: Online ({} peers)", connected_peers)
    } else {
        "Network: Paused".to_string()
    };

    let transfer_label = if active_count > 0 {
        format!("Active Transfers: {}", active_count)
    } else if paused_count > 0 {
        format!("Paused Transfers: {}", paused_count)
    } else {
        "Transfers: Idle".to_string()
    };

    let open_item = MenuItem::with_id(app, "tray_open", "Open BeamDrop", true, None::<&str>)?;
    let net_status_item = MenuItem::with_id(
        app,
        "tray_network_status",
        &network_label,
        true,
        None::<&str>,
    )?;
    let transfer_status_item =
        MenuItem::with_id(app, "tray_transfers", &transfer_label, true, None::<&str>)?;
    let sep1 = PredefinedMenuItem::separator(app)?;

    let send_files_item =
        MenuItem::with_id(app, "tray_send_files", "Send Files", true, None::<&str>)?;
    let send_folder_item =
        MenuItem::with_id(app, "tray_send_folder", "Send Folder", true, None::<&str>)?;
    let devices_item =
        MenuItem::with_id(app, "tray_devices", "Nearby Devices", true, None::<&str>)?;
    let active_transfers_item = MenuItem::with_id(
        app,
        "tray_active_transfers",
        "Active Transfers",
        true,
        None::<&str>,
    )?;
    let sep2 = PredefinedMenuItem::separator(app)?;

    let pause_all_item = MenuItem::with_id(
        app,
        "tray_pause_all",
        "Pause All Transfers",
        active_count > 0,
        None::<&str>,
    )?;
    let resume_all_item = MenuItem::with_id(
        app,
        "tray_resume_all",
        "Resume All Transfers",
        paused_count > 0,
        None::<&str>,
    )?;
    let sep3 = PredefinedMenuItem::separator(app)?;

    let settings_item = MenuItem::with_id(app, "tray_settings", "Settings", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "tray_quit", "Quit BeamDrop", true, None::<&str>)?;

    Menu::with_items(
        app,
        &[
            &open_item,
            &net_status_item,
            &transfer_status_item,
            &sep1,
            &send_files_item,
            &send_folder_item,
            &devices_item,
            &active_transfers_item,
            &sep2,
            &pause_all_item,
            &resume_all_item,
            &sep3,
            &settings_item,
            &quit_item,
        ],
    )
}
