use chrono::Utc;
use mdns_sd::{ServiceDaemon, ServiceEvent, ServiceInfo};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Emitter};
use tokio::sync::watch;
use tokio::task::JoinHandle;

use crate::models::{
    DeviceStatus, DeviceType, DiscoveredDevice, DiscoveryState, LocalDeviceInfo, Platform,
};

pub const SERVICE_TYPE: &str = "_beamdrop._tcp.local.";
pub const PROTOCOL_VERSION: &str = "1.0";
pub const DEFAULT_PORT: u16 = 53317;

pub struct MdnsDiscoveryManager {
    daemon: Option<ServiceDaemon>,
    discovered_devices: Arc<Mutex<HashMap<String, DiscoveredDevice>>>,
    is_active: bool,
    registered_instance: Option<String>,
    stop_signal: Option<Arc<AtomicBool>>,
    shutdown_tx: Option<watch::Sender<bool>>,
    task_handles: Vec<JoinHandle<()>>,
}

impl MdnsDiscoveryManager {
    pub fn new() -> Self {
        Self {
            daemon: None,
            discovered_devices: Arc::new(Mutex::new(HashMap::new())),
            is_active: false,
            registered_instance: None,
            stop_signal: None,
            shutdown_tx: None,
            task_handles: Vec::new(),
        }
    }

    pub fn safe_instance_name(device: &LocalDeviceInfo) -> String {
        let short_id: String = device.id.chars().take(6).collect();
        let clean_name: String = device
            .name
            .trim()
            .chars()
            .map(|c| {
                if c.is_ascii_alphanumeric() || c == '-' {
                    c
                } else {
                    '-'
                }
            })
            .take(24)
            .collect();
        let base = if clean_name.is_empty() {
            "BeamDrop".to_string()
        } else {
            clean_name
        };
        format!(
            "{}-{}",
            base,
            if short_id.is_empty() {
                "node".to_string()
            } else {
                short_id
            }
        )
    }

    pub fn get_discovered_devices(&self) -> Vec<DiscoveredDevice> {
        let map = self
            .discovered_devices
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        map.values().cloned().collect()
    }

    pub fn start(
        &mut self,
        app_handle: AppHandle,
        local_device: &LocalDeviceInfo,
    ) -> Result<DiscoveryState, String> {
        if self.is_active {
            return Ok(self.current_state(local_device));
        }

        let runtime = tokio::runtime::Handle::try_current().map_err(|e| {
            format!(
                "Cannot start mDNS discovery without an active Tokio runtime: {}",
                e
            )
        })?;

        let daemon =
            ServiceDaemon::new().map_err(|e| format!("Failed to create mDNS daemon: {}", e))?;

        let instance_name = Self::safe_instance_name(local_device);
        let host_name = format!("{}.local.", instance_name);

        let mut properties = HashMap::new();
        properties.insert("id".to_string(), local_device.id.clone());
        properties.insert("alias".to_string(), local_device.name.clone());
        properties.insert("model".to_string(), local_device.device_model.clone());
        properties.insert(
            "platform".to_string(),
            serde_json::to_string(&local_device.platform)
                .unwrap_or_default()
                .trim_matches('"')
                .to_string(),
        );
        properties.insert(
            "type".to_string(),
            serde_json::to_string(&local_device.device_type)
                .unwrap_or_default()
                .trim_matches('"')
                .to_string(),
        );
        properties.insert("version".to_string(), local_device.version.clone());
        properties.insert("proto".to_string(), PROTOCOL_VERSION.to_string());
        properties.insert("port".to_string(), local_device.port.to_string());

        let service_info = ServiceInfo::new(
            SERVICE_TYPE,
            &instance_name,
            &host_name,
            "",
            local_device.port,
            properties,
        )
        .map_err(|e| format!("Failed to create mDNS service info: {}", e))?;

        daemon
            .register(service_info)
            .map_err(|e| format!("Failed to register mDNS service: {}", e))?;

        self.registered_instance = Some(instance_name);

        let receiver = daemon
            .browse(SERVICE_TYPE)
            .map_err(|e| format!("Failed to browse mDNS services: {}", e))?;

        let stop_flag = Arc::new(AtomicBool::new(false));
        self.stop_signal = Some(Arc::clone(&stop_flag));

        let (shutdown_tx, shutdown_rx) = watch::channel(false);
        self.shutdown_tx = Some(shutdown_tx);

        let devices_cache = Arc::clone(&self.discovered_devices);
        let my_id = local_device.id.clone();
        let handle_clone = app_handle.clone();
        let stop_browse = Arc::clone(&stop_flag);
        let mut browse_shutdown = shutdown_rx.clone();

        let browse_task = runtime.spawn(async move {
            while !stop_browse.load(Ordering::SeqCst) {
                let event = tokio::select! {
                    biased;
                    changed = browse_shutdown.changed() => {
                        if changed.is_err() || *browse_shutdown.borrow() {
                            break;
                        }
                        continue;
                    }
                    recv_res = receiver.recv_async() => match recv_res {
                        Ok(ev) => ev,
                        Err(_) => break,
                    }
                };
                match event {
                    ServiceEvent::ServiceResolved(info) => {
                        let prop_str = |key: &str| -> Option<String> {
                            info.get_property_val_str(key)
                                .map(str::trim)
                                .filter(|s| !s.is_empty())
                                .map(ToString::to_string)
                        };

                        let device_id = match prop_str("id") {
                            Some(val) => val,
                            None => continue,
                        };

                        if device_id == my_id {
                            continue;
                        }

                        let name =
                            prop_str("alias").unwrap_or_else(|| info.get_fullname().to_string());
                        let model =
                            prop_str("model").unwrap_or_else(|| "Unknown Device".to_string());
                        let proto = prop_str("proto").unwrap_or_else(|| "1.0".to_string());
                        let ver = prop_str("version").unwrap_or_else(|| "1.0.0".to_string());

                        let platform: Platform = prop_str("platform")
                            .and_then(|s| serde_json::from_value(serde_json::Value::String(s)).ok())
                            .unwrap_or_default();

                        let device_type: DeviceType = prop_str("type")
                            .and_then(|s| serde_json::from_value(serde_json::Value::String(s)).ok())
                            .unwrap_or(DeviceType::Desktop);

                        let port = info.get_port();
                        let ip_address = info
                            .get_addresses()
                            .iter()
                            .find(|ip| ip.is_ipv4())
                            .map(|ip| ip.to_string())
                            .or_else(|| info.get_addresses().iter().next().map(|ip| ip.to_string()))
                            .unwrap_or_else(|| "127.0.0.1".to_string());

                        let device = DiscoveredDevice {
                            id: device_id.clone(),
                            name,
                            device_model: model,
                            platform,
                            device_type,
                            version: ver,
                            protocol_version: proto,
                            ip_address,
                            port,
                            status: DeviceStatus::Online,
                            last_seen: Utc::now().timestamp_millis(),
                            fingerprint: prop_str("fingerprint"),
                            raw_service_name: Some(info.get_fullname().to_string()),
                        };

                        let mut cache = devices_cache.lock().unwrap_or_else(|e| e.into_inner());
                        let is_new = !cache.contains_key(&device_id);
                        cache.insert(device_id.clone(), device.clone());
                        drop(cache);

                        if is_new {
                            let _ = handle_clone.emit("discovery:device-discovered", &device);
                        } else {
                            let _ = handle_clone.emit("discovery:device-updated", &device);
                        }
                    }
                    ServiceEvent::ServiceRemoved(_service_type, fullname) => {
                        let mut cache = devices_cache.lock().unwrap_or_else(|e| e.into_inner());
                        let mut removed_id: Option<String> = None;

                        for (id, dev) in cache.iter() {
                            if let Some(ref raw) = dev.raw_service_name {
                                if raw == &fullname {
                                    removed_id = Some(id.clone());
                                    break;
                                }
                            }
                        }

                        if let Some(id) = removed_id {
                            cache.remove(&id);
                            drop(cache);
                            let _ = handle_clone.emit("discovery:device-lost", id);
                        }
                    }
                    _ => {}
                }
            }
        });

        // Background TTL / Health check task — terminates cleanly when `stop()` signals shutdown
        let ttl_cache = Arc::clone(&self.discovered_devices);
        let ttl_handle = app_handle.clone();
        let stop_ttl = Arc::clone(&stop_flag);
        let mut ttl_shutdown = shutdown_rx;
        let ttl_task = runtime.spawn(async move {
            let mut interval = tokio::time::interval(Duration::from_secs(15));
            loop {
                tokio::select! {
                    biased;
                    changed = ttl_shutdown.changed() => {
                        if changed.is_err() || *ttl_shutdown.borrow() {
                            break;
                        }
                    }
                    _ = interval.tick() => {}
                }
                if stop_ttl.load(Ordering::SeqCst) || *ttl_shutdown.borrow() {
                    break;
                }
                let now = Utc::now().timestamp_millis();
                let mut cache = ttl_cache.lock().unwrap_or_else(|e| e.into_inner());
                let mut expired = Vec::new();

                for (id, dev) in cache.iter() {
                    if now - dev.last_seen > 90_000 {
                        expired.push(id.clone());
                    }
                }

                for id in expired {
                    cache.remove(&id);
                    let _ = ttl_handle.emit("discovery:device-lost", id);
                }
            }
        });

        self.task_handles = vec![browse_task, ttl_task];
        self.daemon = Some(daemon);
        self.is_active = true;

        let state = self.current_state(local_device);
        let _ = app_handle.emit("discovery:state-changed", &state);

        Ok(state)
    }

    pub fn shutdown_sync(&mut self) {
        if let Some(flag) = self.stop_signal.take() {
            flag.store(true, Ordering::SeqCst);
        }

        if let Some(tx) = self.shutdown_tx.take() {
            let _ = tx.send(true);
        }

        for handle in self.task_handles.drain(..) {
            handle.abort();
        }

        if let Some(daemon) = self.daemon.take() {
            if let Some(instance) = self.registered_instance.take() {
                let _ = daemon.unregister(&format!("{}.{}", instance, SERVICE_TYPE));
            }
            let _ = daemon.shutdown();
        }

        self.is_active = false;
    }

    pub fn stop(
        &mut self,
        app_handle: &AppHandle,
        local_device: &LocalDeviceInfo,
    ) -> Result<DiscoveryState, String> {
        self.shutdown_sync();

        let state = self.current_state(local_device);
        let _ = app_handle.emit("discovery:state-changed", &state);

        Ok(state)
    }

    pub fn refresh(
        &mut self,
        app_handle: &AppHandle,
        local_device: &LocalDeviceInfo,
    ) -> Result<DiscoveryState, String> {
        if self.is_active {
            if let Some(ref daemon) = self.daemon {
                let _ = daemon.browse(SERVICE_TYPE);
            }
        } else {
            return self.start(app_handle.clone(), local_device);
        }

        Ok(self.current_state(local_device))
    }

    pub fn current_state(&self, local_device: &LocalDeviceInfo) -> DiscoveryState {
        let count = self
            .discovered_devices
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .len();
        DiscoveryState {
            is_active: self.is_active,
            service_type: SERVICE_TYPE.to_string(),
            advertised_name: local_device.name.clone(),
            device_count: count,
        }
    }
}

impl Default for MdnsDiscoveryManager {
    fn default() -> Self {
        Self::new()
    }
}

impl Drop for MdnsDiscoveryManager {
    fn drop(&mut self) {
        self.shutdown_sync();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn generates_safe_mdns_instance_names_for_short_and_unicode_ids() {
        let dev = LocalDeviceInfo {
            id: "ab".to_string(),
            name: "Dev Machine 日本語".to_string(),
            device_model: "Linux".to_string(),
            platform: Platform::Linux,
            device_type: DeviceType::Desktop,
            version: "1.0.0".to_string(),
            protocol_version: "1.0".to_string(),
            port: 53317,
            ip_addresses: vec!["127.0.0.1".to_string()],
            is_discoverable: true,
        };
        let instance = MdnsDiscoveryManager::safe_instance_name(&dev);
        assert!(instance.ends_with("-ab"));
        assert!(!instance.contains(' '));
    }

    #[test]
    fn mdns_manager_constructs_and_shuts_down_synchronously_without_runtime() {
        let mut manager = MdnsDiscoveryManager::new();
        assert!(manager.get_discovered_devices().is_empty());
        manager.shutdown_sync();
    }
}
