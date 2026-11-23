use std::net::{IpAddr, SocketAddr, TcpStream};
use std::time::Duration;
use tauri::State;

use crate::discovery::DEFAULT_PORT;
use crate::models::NetworkInterfaceInfo;
use crate::services::{get_all_interfaces, AppState};

#[tauri::command]
pub async fn get_network_interfaces(
    _state: State<'_, AppState>,
) -> Result<Vec<NetworkInterfaceInfo>, String> {
    Ok(get_all_interfaces())
}

#[tauri::command]
pub async fn ping_device_ip(ip: String) -> Result<bool, String> {
    let trimmed = ip.trim();
    if trimmed.is_empty() {
        return Err("IP address cannot be empty".to_string());
    }

    let parsed: IpAddr = trimmed
        .parse()
        .map_err(|_| format!("Invalid IP address format: '{}'", trimmed))?;

    if parsed.is_loopback() {
        return Ok(true);
    }

    let addr = SocketAddr::new(parsed, DEFAULT_PORT);
    let reachable = tokio::task::spawn_blocking(move || {
        TcpStream::connect_timeout(&addr, Duration::from_millis(350)).is_ok()
    })
    .await
    .map_err(|e| format!("Network probe failed: {}", e))?;

    Ok(reachable)
}
