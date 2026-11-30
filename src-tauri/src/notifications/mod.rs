use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter};
use uuid::Uuid;

use crate::preferences::NotificationSettings;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopNotificationEvent {
    pub id: String,
    pub category: String,
    pub title: String,
    pub body: String,
    pub level: String,
    pub timestamp: i64,
    pub transfer_id: Option<String>,
    pub device_id: Option<String>,
    pub destination_directory: Option<String>,
}

pub struct NotificationManager {
    enabled: AtomicBool,
    settings: Mutex<NotificationSettings>,
    recent_keys: Mutex<HashMap<String, i64>>,
}

impl NotificationManager {
    pub fn new() -> Self {
        Self {
            enabled: AtomicBool::new(true),
            settings: Mutex::new(NotificationSettings::default()),
            recent_keys: Mutex::new(HashMap::new()),
        }
    }

    pub fn set_enabled(&self, enabled: bool) {
        self.enabled.store(enabled, Ordering::SeqCst);
        if let Ok(mut s) = self.settings.lock() {
            s.enabled = enabled;
        }
    }

    pub fn is_enabled(&self) -> bool {
        self.enabled.load(Ordering::SeqCst)
    }

    pub fn set_settings(&self, settings: NotificationSettings) {
        self.enabled.store(settings.enabled, Ordering::SeqCst);
        if let Ok(mut lock) = self.settings.lock() {
            *lock = settings;
        }
    }

    pub fn get_settings(&self) -> NotificationSettings {
        self.settings.lock().unwrap().clone()
    }

    fn allows_category(&self, category: &str) -> bool {
        if !self.is_enabled() {
            return false;
        }
        let s = self.settings.lock().unwrap();
        if !s.enabled {
            return false;
        }
        match category {
            "incoming_transfer" => s.incoming_transfer,
            "transfer_started" => s.transfer_started,
            "transfer_completed" => s.transfer_completed,
            "transfer_failed" => s.transfer_failed,
            "device_connection" => s.device_connection,
            "device_discovery" => s.device_discovery,
            "security_alert" => s.security_alerts,
            _ => true,
        }
    }

    /// Dispatches a deduplicated desktop notification event if enabled
    pub fn send_notification(
        &self,
        app: Option<&AppHandle>,
        dedup_key: &str,
        title: &str,
        body: &str,
        level: &str,
    ) {
        let inferred_category = infer_category(dedup_key, level);
        self.send_categorized_notification(
            app,
            dedup_key,
            inferred_category,
            title,
            body,
            level,
            None,
            None,
            None,
        );
    }

    #[allow(clippy::too_many_arguments)]
    pub fn send_categorized_notification(
        &self,
        app: Option<&AppHandle>,
        dedup_key: &str,
        category: &str,
        title: &str,
        body: &str,
        level: &str,
        transfer_id: Option<String>,
        device_id: Option<String>,
        destination_directory: Option<String>,
    ) {
        if !self.allows_category(category) {
            return;
        }

        let now = chrono::Utc::now().timestamp_millis();
        if let Ok(mut map) = self.recent_keys.lock() {
            // Suppress duplicate notifications within a 2.5s window
            if let Some(&prev_ts) = map.get(dedup_key) {
                if now - prev_ts < 2500 {
                    return;
                }
            }
            map.insert(dedup_key.to_string(), now);
            map.retain(|_, ts| now - *ts < 30_000);
        }

        let event_payload = DesktopNotificationEvent {
            id: format!("notif-{}", Uuid::new_v4()),
            category: category.to_string(),
            title: title.to_string(),
            body: body.to_string(),
            level: level.to_string(),
            timestamp: now,
            transfer_id,
            device_id,
            destination_directory,
        };

        println!(
            "[Desktop Notification][{}][{}] {} - {}",
            category, level, title, body
        );
        if let Some(handle) = app {
            // Emit legacy event for existing handlers and Phase 8 standardized event
            let _ = handle.emit("desktop-notification", &event_payload);
            let _ = handle.emit("notification_received", &event_payload);
        }
    }
}

impl Default for NotificationManager {
    fn default() -> Self {
        Self::new()
    }
}

fn infer_category(dedup_key: &str, level: &str) -> &'static str {
    if dedup_key.starts_with("incoming") {
        "incoming_transfer"
    } else if dedup_key.starts_with("started") {
        "transfer_started"
    } else if dedup_key.starts_with("done") || dedup_key.starts_with("complete") {
        "transfer_completed"
    } else if dedup_key.starts_with("fail") || level == "error" {
        "transfer_failed"
    } else if dedup_key.starts_with("conn") || dedup_key.starts_with("device") {
        "device_connection"
    } else if dedup_key.starts_with("sec") || dedup_key.starts_with("pair") {
        "security_alert"
    } else {
        "info"
    }
}
