use serde::{Deserialize, Serialize};
use std::sync::Mutex;

use crate::audit::SecurityRepository;

const KEY_APP_PREFS: &str = "app_preferences_v1";
const KEY_NOTIF_SETTINGS: &str = "notification_settings_v1";
const KEY_ONBOARDING_STATUS: &str = "onboarding_status_v1";
const KEY_ACCESSIBILITY: &str = "accessibility_settings_v1";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApplicationPreferences {
    pub theme: String,
    pub language: String,
    pub ui_scale: f32,
    pub launch_on_startup: bool,
    pub launch_minimized: bool,
    pub minimize_to_tray_on_close: bool,
    pub minimize_to_tray_on_minimize: bool,
    pub show_tray_icon: bool,
    pub continue_transfers_in_background: bool,
    pub sidebar_collapsed: bool,
}

impl Default for ApplicationPreferences {
    fn default() -> Self {
        Self {
            theme: "dark".to_string(),
            language: "en".to_string(),
            ui_scale: 1.0,
            launch_on_startup: false,
            launch_minimized: false,
            minimize_to_tray_on_close: true,
            minimize_to_tray_on_minimize: false,
            show_tray_icon: true,
            continue_transfers_in_background: true,
            sidebar_collapsed: false,
        }
    }
}

impl ApplicationPreferences {
    pub fn sanitized(mut self) -> Self {
        if !matches!(self.theme.as_str(), "light" | "dark" | "system") {
            self.theme = "dark".to_string();
        }
        if self.language.trim().is_empty() {
            self.language = "en".to_string();
        }
        if !self.ui_scale.is_finite() {
            self.ui_scale = 1.0;
        }
        self.ui_scale = self.ui_scale.clamp(0.85, 1.25);
        self
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationSettings {
    pub enabled: bool,
    pub incoming_transfer: bool,
    pub transfer_started: bool,
    pub transfer_completed: bool,
    pub transfer_failed: bool,
    pub device_connection: bool,
    pub device_discovery: bool,
    pub security_alerts: bool,
    pub sound_enabled: bool,
}

impl Default for NotificationSettings {
    fn default() -> Self {
        Self {
            enabled: true,
            incoming_transfer: true,
            transfer_started: false,
            transfer_completed: true,
            transfer_failed: true,
            device_connection: true,
            device_discovery: false,
            security_alerts: true,
            sound_enabled: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OnboardingStatus {
    pub completed: bool,
    pub skipped: bool,
    pub current_step: String,
    pub completed_steps: Vec<String>,
    pub completed_at: Option<i64>,
}

impl Default for OnboardingStatus {
    fn default() -> Self {
        Self {
            completed: false,
            skipped: false,
            current_step: "welcome".to_string(),
            completed_steps: Vec::new(),
            completed_at: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AccessibilitySettings {
    pub reduced_motion: bool,
    pub high_contrast: bool,
    pub keyboard_hints: bool,
    pub screen_reader_announcements: bool,
}

impl Default for AccessibilitySettings {
    fn default() -> Self {
        Self {
            reduced_motion: false,
            high_contrast: false,
            keyboard_hints: true,
            screen_reader_announcements: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrayStatus {
    pub visible: bool,
    pub active_transfers_count: usize,
    pub paused_transfers_count: usize,
    pub connected_devices_count: usize,
    pub network_active: bool,
    pub is_window_hidden: bool,
    pub tooltip: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApplicationStatus {
    pub version: String,
    pub protocol_version: String,
    pub platform: String,
    pub arch: String,
    pub window_visible: bool,
    pub minimized_to_tray: bool,
    pub background_transfers_running: bool,
    pub active_transfers_count: usize,
    pub network_service_running: bool,
    pub discovery_active: bool,
    pub connected_peers_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemIntegrationStatus {
    pub platform: String,
    pub native_dialogs_supported: bool,
    pub native_notifications_supported: bool,
    pub system_tray_supported: bool,
    pub reveal_in_file_manager_supported: bool,
    pub clipboard_supported: bool,
    pub tray_active: bool,
    pub minimized_to_tray: bool,
}

pub struct PreferencesManager {
    security_repo: std::sync::Arc<SecurityRepository>,
    app_prefs: Mutex<ApplicationPreferences>,
    notification_settings: Mutex<NotificationSettings>,
    onboarding_status: Mutex<OnboardingStatus>,
    accessibility_settings: Mutex<AccessibilitySettings>,
}

impl PreferencesManager {
    pub fn new(security_repo: std::sync::Arc<SecurityRepository>) -> Self {
        let app_prefs = Self::load_json(&security_repo, KEY_APP_PREFS).unwrap_or_default();
        let notification_settings =
            Self::load_json(&security_repo, KEY_NOTIF_SETTINGS).unwrap_or_default();
        let onboarding_status =
            Self::load_json(&security_repo, KEY_ONBOARDING_STATUS).unwrap_or_default();
        let accessibility_settings =
            Self::load_json(&security_repo, KEY_ACCESSIBILITY).unwrap_or_default();

        Self {
            security_repo,
            app_prefs: Mutex::new(app_prefs),
            notification_settings: Mutex::new(notification_settings),
            onboarding_status: Mutex::new(onboarding_status),
            accessibility_settings: Mutex::new(accessibility_settings),
        }
    }

    fn load_json<T: serde::de::DeserializeOwned>(
        repo: &SecurityRepository,
        key: &str,
    ) -> Option<T> {
        repo.get_setting_json(key)
            .ok()
            .flatten()
            .and_then(|raw| serde_json::from_str::<T>(&raw).ok())
    }

    fn save_json<T: Serialize>(&self, key: &str, value: &T) -> Result<(), String> {
        let json = serde_json::to_string(value)
            .map_err(|e| format!("Failed to serialize setting {}: {}", key, e))?;
        self.security_repo.set_setting_json(key, &json)
    }

    pub fn get_preferences(&self) -> ApplicationPreferences {
        self.app_prefs
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone()
    }

    pub fn update_preferences(
        &self,
        prefs: ApplicationPreferences,
    ) -> Result<ApplicationPreferences, String> {
        let clean = prefs.sanitized();
        self.save_json(KEY_APP_PREFS, &clean)?;
        *self.app_prefs.lock().unwrap_or_else(|e| e.into_inner()) = clean.clone();
        Ok(clean)
    }

    pub fn get_notification_settings(&self) -> NotificationSettings {
        self.notification_settings
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone()
    }

    pub fn update_notification_settings(
        &self,
        settings: NotificationSettings,
    ) -> Result<NotificationSettings, String> {
        self.save_json(KEY_NOTIF_SETTINGS, &settings)?;
        *self
            .notification_settings
            .lock()
            .unwrap_or_else(|e| e.into_inner()) = settings.clone();
        Ok(settings)
    }

    pub fn get_onboarding_status(&self) -> OnboardingStatus {
        self.onboarding_status
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone()
    }

    pub fn update_onboarding_status(
        &self,
        mut status: OnboardingStatus,
    ) -> Result<OnboardingStatus, String> {
        if status.completed && status.completed_at.is_none() {
            status.completed_at = Some(chrono::Utc::now().timestamp_millis());
        }
        self.save_json(KEY_ONBOARDING_STATUS, &status)?;
        *self
            .onboarding_status
            .lock()
            .unwrap_or_else(|e| e.into_inner()) = status.clone();
        Ok(status)
    }

    pub fn reset_onboarding(&self) -> Result<OnboardingStatus, String> {
        let fresh = OnboardingStatus::default();
        self.save_json(KEY_ONBOARDING_STATUS, &fresh)?;
        *self
            .onboarding_status
            .lock()
            .unwrap_or_else(|e| e.into_inner()) = fresh.clone();
        Ok(fresh)
    }

    pub fn get_accessibility_settings(&self) -> AccessibilitySettings {
        self.accessibility_settings
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone()
    }

    pub fn update_accessibility_settings(
        &self,
        settings: AccessibilitySettings,
    ) -> Result<AccessibilitySettings, String> {
        self.save_json(KEY_ACCESSIBILITY, &settings)?;
        *self
            .accessibility_settings
            .lock()
            .unwrap_or_else(|e| e.into_inner()) = settings.clone();
        Ok(settings)
    }
}
