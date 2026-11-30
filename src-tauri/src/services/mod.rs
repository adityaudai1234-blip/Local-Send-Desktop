use std::sync::{Arc, Mutex};
use uuid::Uuid;

use crate::audit::{SecurityAuditLogger, SecurityRepository};
use crate::diagnostics::{DiagnosticsLogger, LogLevel};
use crate::discovery::MdnsDiscoveryManager;
use crate::file_system::storage::get_app_data_directory;
use crate::history::repository::HistoryRepository;
use crate::models::{DeviceType, LocalDeviceInfo, NetworkInterfaceInfo, Platform};
use crate::networking::ConnectionManager;
use crate::notifications::NotificationManager;
use crate::pairing::HandshakeManager;
use crate::preferences::PreferencesManager;
use crate::privacy::PrivacyManager;
use crate::security::{IdentityManager, KeyManager, SecureSessionManager};
use crate::transfers::TransferManager;
use crate::trusted_devices::TrustedDeviceManager;
use crate::updater::UpdaterManager;

pub struct AppState {
    pub local_device: Arc<Mutex<LocalDeviceInfo>>,
    pub discovery_manager: Arc<Mutex<MdnsDiscoveryManager>>,
    pub key_manager: Arc<KeyManager>,
    pub identity_manager: Arc<IdentityManager>,
    pub handshake_manager: Arc<HandshakeManager>,
    pub trusted_devices_manager: Arc<TrustedDeviceManager>,
    pub connection_manager: Arc<ConnectionManager>,
    pub transfer_manager: Arc<TransferManager>,
    pub history_repository: Arc<HistoryRepository>,
    pub notification_manager: Arc<NotificationManager>,
    pub security_repo: Arc<SecurityRepository>,
    pub security_audit: Arc<SecurityAuditLogger>,
    pub secure_session_manager: Arc<SecureSessionManager>,
    pub privacy_manager: Arc<PrivacyManager>,
    pub preferences_manager: Arc<PreferencesManager>,
    pub diagnostics: Arc<DiagnosticsLogger>,
    pub updater_manager: Arc<UpdaterManager>,
}

impl AppState {
    pub fn new() -> Self {
        let initial_device_id = Uuid::new_v4().to_string();
        let default_name = default_device_name();
        let platform = Platform::default();
        let ip_addresses = detect_local_ips();

        let data_dir = get_app_data_directory();
        let logs_dir = data_dir.join("logs");
        let diagnostics = Arc::new(DiagnosticsLogger::new(Some(logs_dir)));

        let sec_db_path = data_dir.join("beamdrop_security.sqlite");
        let security_repo = Arc::new(
            SecurityRepository::new(&sec_db_path.to_string_lossy()).unwrap_or_else(|err| {
                diagnostics.log(
                    LogLevel::WARN,
                    "storage",
                    "Falling back to in-memory security repository",
                    Some(&err.to_string()),
                );
                SecurityRepository::new_in_memory().expect("in-memory security sqlite failed")
            }),
        );
        let security_audit = Arc::new(SecurityAuditLogger::new(Arc::clone(&security_repo)));
        let identity_manager = Arc::new(IdentityManager::new(
            initial_device_id,
            Arc::clone(&security_repo),
        ));
        let stable_device_id = identity_manager.get_public_identity().device_id;

        let privacy_manager = Arc::new(PrivacyManager::new(
            Arc::clone(&security_repo),
            Arc::clone(&security_audit),
        ));
        let preferences_manager = Arc::new(PreferencesManager::new(Arc::clone(&security_repo)));
        let secure_session_manager =
            Arc::new(SecureSessionManager::new(Arc::clone(&security_audit)));
        let updater_manager = Arc::new(UpdaterManager::new(
            Arc::clone(&security_repo),
            Arc::clone(&diagnostics),
        ));

        let local_device = LocalDeviceInfo {
            id: stable_device_id,
            name: default_name,
            device_model: default_device_model(&platform),
            platform,
            device_type: DeviceType::Desktop,
            version: env!("CARGO_PKG_VERSION").to_string(),
            protocol_version: "1.0".to_string(),
            port: 53317,
            ip_addresses,
            is_discoverable: privacy_manager.is_discovery_enabled(),
        };

        let conn_mgr = Arc::new(ConnectionManager::new(
            Arc::clone(&security_repo),
            Arc::clone(&security_audit),
            Arc::clone(&secure_session_manager),
        ));
        let trusted_mgr = Arc::new(TrustedDeviceManager::new());

        let tx_db_path = data_dir.join("beamdrop_transfers.sqlite");
        let history_repo = Arc::new(
            HistoryRepository::new(&tx_db_path.to_string_lossy()).unwrap_or_else(|err| {
                diagnostics.log(
                    LogLevel::WARN,
                    "storage",
                    "Falling back to in-memory history repository",
                    Some(&err.to_string()),
                );
                HistoryRepository::new_in_memory().expect("in-memory sqlite failed")
            }),
        );
        let notif_mgr = Arc::new(NotificationManager::new());
        let mut notif_settings = preferences_manager.get_notification_settings();
        if !privacy_manager.get_settings().notifications_enabled {
            notif_settings.enabled = false;
        }
        notif_mgr.set_settings(notif_settings);

        let transfer_mgr = Arc::new(TransferManager::new(
            conn_mgr.clone(),
            history_repo.clone(),
            notif_mgr.clone(),
            trusted_mgr.clone(),
            security_repo.clone(),
        ));

        diagnostics.log(
            LogLevel::INFO,
            "runtime",
            "BeamDrop backend services initialized",
            Some(&format!(
                "version={} platform={}",
                env!("CARGO_PKG_VERSION"),
                std::env::consts::OS
            )),
        );

        Self {
            local_device: Arc::new(Mutex::new(local_device)),
            discovery_manager: Arc::new(Mutex::new(MdnsDiscoveryManager::new())),
            key_manager: Arc::new(KeyManager::new()),
            identity_manager,
            handshake_manager: Arc::new(HandshakeManager::new()),
            trusted_devices_manager: trusted_mgr,
            connection_manager: conn_mgr,
            transfer_manager: transfer_mgr,
            history_repository: history_repo,
            notification_manager: notif_mgr,
            security_repo,
            security_audit,
            secure_session_manager,
            privacy_manager,
            preferences_manager,
            diagnostics,
            updater_manager,
        }
    }

    pub fn get_local_device(&self) -> LocalDeviceInfo {
        self.local_device
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone()
    }

    pub fn set_device_name(&self, new_name: String) -> LocalDeviceInfo {
        let mut dev = self.local_device.lock().unwrap_or_else(|e| e.into_inner());
        dev.name = new_name.trim().to_string();
        dev.clone()
    }
}

impl Default for AppState {
    fn default() -> Self {
        Self::new()
    }
}

fn default_device_name() -> String {
    if cfg!(target_os = "macos") {
        "MacBook Pro".to_string()
    } else if cfg!(target_os = "windows") {
        "Windows Desktop".to_string()
    } else if cfg!(target_os = "linux") {
        "Linux Workstation".to_string()
    } else if cfg!(target_os = "android") {
        "Android Device".to_string()
    } else if cfg!(target_os = "ios") {
        "iPhone".to_string()
    } else {
        "BeamDrop Device".to_string()
    }
}

fn default_device_model(platform: &Platform) -> String {
    match platform {
        Platform::MacOS => "Apple Mac",
        Platform::Windows => "PC (x86_64)",
        Platform::Linux => "Linux Desktop",
        Platform::Android => "Android Handset",
        Platform::Ios => "iOS Device",
        Platform::Web => "Web Browser",
        Platform::Unknown => "Generic System",
    }
    .to_string()
}

pub fn detect_local_ips() -> Vec<String> {
    let mut ips = Vec::new();
    if let Ok(ip) = local_ip_address::local_ip() {
        ips.push(ip.to_string());
    }
    if ips.is_empty() {
        ips.push("127.0.0.1".to_string());
    }
    ips
}

pub fn get_all_interfaces() -> Vec<NetworkInterfaceInfo> {
    let mut results = Vec::new();
    if let Ok(ip) = local_ip_address::local_ip() {
        results.push(NetworkInterfaceInfo {
            name: "Primary Interface".to_string(),
            ip_address: ip.to_string(),
            is_default: true,
        });
    }
    if results.is_empty() {
        results.push(NetworkInterfaceInfo {
            name: "Loopback Interface".to_string(),
            ip_address: "127.0.0.1".to_string(),
            is_default: true,
        });
    }
    results
}
