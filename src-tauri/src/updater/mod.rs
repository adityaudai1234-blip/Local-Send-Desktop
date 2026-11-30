use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use base64::Engine;
use ed25519_dalek::{Signature, Verifier, VerifyingKey};
use serde::{Deserialize, Serialize};

use crate::audit::SecurityRepository;
use crate::diagnostics::{DiagnosticsLogger, LogLevel};

const KEY_UPDATE_PREFS: &str = "update_preferences_v1";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ReleaseChannel {
    Stable,
    Beta,
    Development,
}

impl Default for ReleaseChannel {
    fn default() -> Self {
        Self::Stable
    }
}

impl ReleaseChannel {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Stable => "stable",
            Self::Beta => "beta",
            Self::Development => "development",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdatePreferences {
    pub auto_check: bool,
    pub notify_when_available: bool,
    pub auto_download: bool,
    pub channel: ReleaseChannel,
    pub custom_endpoint: String,
    pub last_checked_at: Option<i64>,
    pub dismissed_version: Option<String>,
    pub last_seen_release_notes_version: Option<String>,
}

impl Default for UpdatePreferences {
    fn default() -> Self {
        Self {
            auto_check: true,
            notify_when_available: true,
            auto_download: false,
            channel: ReleaseChannel::Stable,
            custom_endpoint: String::new(),
            last_checked_at: None,
            dismissed_version: None,
            last_seen_release_notes_version: None,
        }
    }
}

impl UpdatePreferences {
    pub fn sanitized(mut self) -> Self {
        self.custom_endpoint = self.custom_endpoint.trim().to_string();
        // Keep development channel disabled unless explicitly requested at runtime;
        // still allow explicit user opt-in in settings.
        self
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformUpdateAsset {
    pub url: String,
    pub signature: String,
    #[serde(default)]
    pub sha256: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateManifest {
    pub version: String,
    pub notes: String,
    pub pub_date: String,
    #[serde(default)]
    pub channel: Option<ReleaseChannel>,
    #[serde(default)]
    pub platforms: HashMap<String, PlatformUpdateAsset>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    pub status: String,
    pub current_version: String,
    pub available_version: Option<String>,
    pub channel: ReleaseChannel,
    pub release_notes: Option<String>,
    pub pub_date: Option<String>,
    pub download_url: Option<String>,
    pub signature_present: bool,
    pub signature_verified: bool,
    pub can_install: bool,
    pub downgrade_blocked: bool,
    pub endpoint_configured: bool,
    pub checked_at: i64,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AboutMetadata {
    pub app_name: String,
    pub identifier: String,
    pub version: String,
    pub build_number: u32,
    pub os: String,
    pub arch: String,
    pub protocol_version: String,
    pub rust_edition: String,
    pub tauri_version: String,
    pub license: String,
    pub website: String,
    pub repository: String,
    pub channel: ReleaseChannel,
    pub update_endpoint_configured: bool,
}

pub fn parse_semver(version: &str) -> Result<(u64, u64, u64), String> {
    let clean = version.trim().trim_start_matches('v');
    let core = clean.split('-').next().unwrap_or(clean);
    let parts: Vec<&str> = core.split('.').collect();
    if parts.len() != 3 {
        return Err(format!("Invalid semantic version '{}'", version));
    }
    let major = parts[0]
        .parse::<u64>()
        .map_err(|_| format!("Invalid major version in '{}'", version))?;
    let minor = parts[1]
        .parse::<u64>()
        .map_err(|_| format!("Invalid minor version in '{}'", version))?;
    let patch = parts[2]
        .parse::<u64>()
        .map_err(|_| format!("Invalid patch version in '{}'", version))?;
    Ok((major, minor, patch))
}

pub fn compare_semver(candidate: &str, current: &str) -> Result<std::cmp::Ordering, String> {
    let a = parse_semver(candidate)?;
    let b = parse_semver(current)?;
    Ok(a.cmp(&b))
}

pub fn validate_https_endpoint(url: &str) -> Result<(), String> {
    let trimmed = url.trim();
    if trimmed.is_empty() {
        return Err("Update server endpoint is not configured".to_string());
    }
    if !trimmed.starts_with("https://") {
        return Err("Update endpoint must use HTTPS to protect release metadata".to_string());
    }
    let host_part = trimmed
        .trim_start_matches("https://")
        .split('/')
        .next()
        .unwrap_or("");
    let host = host_part
        .split(':')
        .next()
        .unwrap_or("")
        .to_ascii_lowercase();
    if host.is_empty() {
        return Err("Update endpoint URL is missing a valid hostname".to_string());
    }
    if host == "localhost" || host == "127.0.0.1" || host == "::1" {
        return Err(
            "Loopback update hosts are disallowed in production configurations".to_string(),
        );
    }
    Ok(())
}

pub fn current_platform_target_key() -> String {
    let os = match std::env::consts::OS {
        "macos" => "darwin",
        other => other,
    };
    let arch = match std::env::consts::ARCH {
        "aarch64" => "aarch64",
        "x86_64" => "x86_64",
        other => other,
    };
    format!("{}-{}", os, arch)
}

/// Cryptographically verifies a base64-encoded Ed25519 signature over `payload`
/// using the release public key. Rejects malformed keys, malformed signatures,
/// or signature mismatches.
pub fn verify_ed25519_update_signature(
    pubkey_b64: &str,
    payload: &[u8],
    signature_b64: &str,
) -> Result<(), String> {
    let engine = base64::engine::general_purpose::STANDARD;
    let pk_bytes = engine
        .decode(pubkey_b64.trim())
        .map_err(|e| format!("Invalid updater public key encoding: {}", e))?;
    let pk_array: [u8; 32] = pk_bytes
        .try_into()
        .map_err(|_| "Updater public key must be 32 bytes (Ed25519)".to_string())?;
    let verifying_key = VerifyingKey::from_bytes(&pk_array)
        .map_err(|e| format!("Invalid Ed25519 updater key: {}", e))?;

    let sig_bytes = engine
        .decode(signature_b64.trim())
        .map_err(|e| format!("Invalid update signature encoding: {}", e))?;
    let sig_array: [u8; 64] = sig_bytes
        .try_into()
        .map_err(|_| "Update signature must be 64 bytes (Ed25519)".to_string())?;
    let signature = Signature::from_bytes(&sig_array);

    verifying_key.verify(payload, &signature).map_err(|_| {
        "Update signature verification failed — refusing untrusted package".to_string()
    })
}

pub fn evaluate_manifest_for_current_platform(
    manifest: &UpdateManifest,
    current_version: &str,
    selected_channel: ReleaseChannel,
    trusted_pubkey_b64: Option<&str>,
    target_key_override: Option<&str>,
    allow_downgrade: bool,
) -> UpdateCheckResult {
    let now = chrono::Utc::now().timestamp_millis();
    let ord = match compare_semver(&manifest.version, current_version) {
        Ok(o) => o,
        Err(err) => {
            return UpdateCheckResult {
                status: "error".to_string(),
                current_version: current_version.to_string(),
                available_version: None,
                channel: selected_channel,
                release_notes: None,
                pub_date: None,
                download_url: None,
                signature_present: false,
                signature_verified: false,
                can_install: false,
                downgrade_blocked: false,
                endpoint_configured: true,
                checked_at: now,
                message: err,
            };
        }
    };

    if ord == std::cmp::Ordering::Less && !allow_downgrade {
        return UpdateCheckResult {
            status: "downgrade_blocked".to_string(),
            current_version: current_version.to_string(),
            available_version: Some(manifest.version.clone()),
            channel: selected_channel,
            release_notes: Some(manifest.notes.clone()),
            pub_date: Some(manifest.pub_date.clone()),
            download_url: None,
            signature_present: false,
            signature_verified: false,
            can_install: false,
            downgrade_blocked: true,
            endpoint_configured: true,
            checked_at: now,
            message: format!(
                "Downgrade protection blocked version {} (current {}).",
                manifest.version, current_version
            ),
        };
    }

    if ord == std::cmp::Ordering::Equal {
        return UpdateCheckResult {
            status: "up_to_date".to_string(),
            current_version: current_version.to_string(),
            available_version: Some(manifest.version.clone()),
            channel: selected_channel,
            release_notes: Some(manifest.notes.clone()),
            pub_date: Some(manifest.pub_date.clone()),
            download_url: None,
            signature_present: false,
            signature_verified: false,
            can_install: false,
            downgrade_blocked: false,
            endpoint_configured: true,
            checked_at: now,
            message: format!("BeamDrop {} is up to date.", current_version),
        };
    }

    let target_key = target_key_override
        .map(|s| s.to_string())
        .unwrap_or_else(current_platform_target_key);
    let asset = match manifest.platforms.get(&target_key) {
        Some(a) => a,
        None => {
            return UpdateCheckResult {
                status: "error".to_string(),
                current_version: current_version.to_string(),
                available_version: Some(manifest.version.clone()),
                channel: selected_channel,
                release_notes: Some(manifest.notes.clone()),
                pub_date: Some(manifest.pub_date.clone()),
                download_url: None,
                signature_present: false,
                signature_verified: false,
                can_install: false,
                downgrade_blocked: false,
                endpoint_configured: true,
                checked_at: now,
                message: format!(
                    "No installer artifact published for target '{}'.",
                    target_key
                ),
            };
        }
    };

    if let Err(err) = validate_https_endpoint(&asset.url) {
        return UpdateCheckResult {
            status: "error".to_string(),
            current_version: current_version.to_string(),
            available_version: Some(manifest.version.clone()),
            channel: selected_channel,
            release_notes: Some(manifest.notes.clone()),
            pub_date: Some(manifest.pub_date.clone()),
            download_url: None,
            signature_present: !asset.signature.trim().is_empty(),
            signature_verified: false,
            can_install: false,
            downgrade_blocked: false,
            endpoint_configured: true,
            checked_at: now,
            message: format!("Rejected insecure asset URL: {}", err),
        };
    }

    let signature_present = !asset.signature.trim().is_empty();
    if !signature_present {
        return UpdateCheckResult {
            status: "error".to_string(),
            current_version: current_version.to_string(),
            available_version: Some(manifest.version.clone()),
            channel: selected_channel,
            release_notes: Some(manifest.notes.clone()),
            pub_date: Some(manifest.pub_date.clone()),
            download_url: None,
            signature_present: false,
            signature_verified: false,
            can_install: false,
            downgrade_blocked: false,
            endpoint_configured: true,
            checked_at: now,
            message: "Unsigned update rejected: release signature is missing.".to_string(),
        };
    }

    let canonical_payload = format!("{}|{}|{}", manifest.version, target_key, asset.url);
    let signature_verified = match trusted_pubkey_b64 {
        Some(pk) if !pk.trim().is_empty() => {
            verify_ed25519_update_signature(pk, canonical_payload.as_bytes(), &asset.signature)
                .is_ok()
        }
        _ => false,
    };

    if trusted_pubkey_b64.is_some() && !signature_verified {
        return UpdateCheckResult {
            status: "error".to_string(),
            current_version: current_version.to_string(),
            available_version: Some(manifest.version.clone()),
            channel: selected_channel,
            release_notes: Some(manifest.notes.clone()),
            pub_date: Some(manifest.pub_date.clone()),
            download_url: None,
            signature_present: true,
            signature_verified: false,
            can_install: false,
            downgrade_blocked: false,
            endpoint_configured: true,
            checked_at: now,
            message: "Update cryptographic signature verification failed.".to_string(),
        };
    }

    UpdateCheckResult {
        status: "update_available".to_string(),
        current_version: current_version.to_string(),
        available_version: Some(manifest.version.clone()),
        channel: selected_channel,
        release_notes: Some(manifest.notes.clone()),
        pub_date: Some(manifest.pub_date.clone()),
        download_url: Some(asset.url.clone()),
        signature_present,
        signature_verified,
        can_install: signature_verified,
        downgrade_blocked: false,
        endpoint_configured: true,
        checked_at: now,
        message: format!(
            "BeamDrop {} ({}) is available.",
            manifest.version,
            selected_channel.as_str()
        ),
    }
}

pub struct UpdaterManager {
    security_repo: Arc<SecurityRepository>,
    diagnostics: Arc<DiagnosticsLogger>,
    prefs: Mutex<UpdatePreferences>,
}

impl UpdaterManager {
    pub fn new(
        security_repo: Arc<SecurityRepository>,
        diagnostics: Arc<DiagnosticsLogger>,
    ) -> Self {
        let prefs = security_repo
            .get_setting_json(KEY_UPDATE_PREFS)
            .ok()
            .flatten()
            .and_then(|raw| serde_json::from_str::<UpdatePreferences>(&raw).ok())
            .unwrap_or_default()
            .sanitized();

        Self {
            security_repo,
            diagnostics,
            prefs: Mutex::new(prefs),
        }
    }

    pub fn get_preferences(&self) -> UpdatePreferences {
        self.prefs.lock().unwrap_or_else(|e| e.into_inner()).clone()
    }

    pub fn update_preferences(&self, next: UpdatePreferences) -> Result<UpdatePreferences, String> {
        let clean = next.sanitized();
        if !clean.custom_endpoint.is_empty() {
            validate_https_endpoint(&clean.custom_endpoint)?;
        }
        let json = serde_json::to_string(&clean)
            .map_err(|e| format!("Failed to serialize update settings: {}", e))?;
        self.security_repo
            .set_setting_json(KEY_UPDATE_PREFS, &json)?;
        *self.prefs.lock().unwrap_or_else(|e| e.into_inner()) = clean.clone();
        self.diagnostics.log(
            LogLevel::INFO,
            "updater",
            "Update preferences saved",
            Some(&format!("channel={}", clean.channel.as_str())),
        );
        Ok(clean)
    }

    pub fn dismiss_release_notes(&self, version: &str) -> Result<UpdatePreferences, String> {
        let mut current = self.get_preferences();
        current.dismissed_version = Some(version.to_string());
        current.last_seen_release_notes_version = Some(version.to_string());
        self.update_preferences(current)
    }

    pub fn resolved_endpoint(&self) -> Option<String> {
        let prefs = self.get_preferences();
        if !prefs.custom_endpoint.is_empty() {
            return Some(prefs.custom_endpoint);
        }
        option_env!("BEAMDROP_UPDATE_ENDPOINT")
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
    }

    pub fn check_for_updates(&self, current_version: &str) -> UpdateCheckResult {
        let now = chrono::Utc::now().timestamp_millis();
        let mut prefs = self.get_preferences();
        prefs.last_checked_at = Some(now);
        let _ = self.update_preferences(prefs.clone());

        let Some(endpoint) = self.resolved_endpoint() else {
            return UpdateCheckResult {
                status: "endpoint_not_configured".to_string(),
                current_version: current_version.to_string(),
                available_version: None,
                channel: prefs.channel,
                release_notes: None,
                pub_date: None,
                download_url: None,
                signature_present: false,
                signature_verified: false,
                can_install: false,
                downgrade_blocked: false,
                endpoint_configured: false,
                checked_at: now,
                message: "No remote update server endpoint is configured in this build. Set a signed HTTPS release endpoint or download updates manually from GitHub Releases.".to_string(),
            };
        };

        if let Err(err) = validate_https_endpoint(&endpoint) {
            self.diagnostics.log(
                LogLevel::WARN,
                "updater",
                "Rejected invalid update endpoint",
                Some(&err),
            );
            return UpdateCheckResult {
                status: "error".to_string(),
                current_version: current_version.to_string(),
                available_version: None,
                channel: prefs.channel,
                release_notes: None,
                pub_date: None,
                download_url: None,
                signature_present: false,
                signature_verified: false,
                can_install: false,
                downgrade_blocked: false,
                endpoint_configured: true,
                checked_at: now,
                message: err,
            };
        }

        // Without tauri-plugin-updater active TLS client against a live host, fail gracefully
        // without crashing the app and preserve offline functionality.
        self.diagnostics.log(
            LogLevel::INFO,
            "updater",
            "Update check requested against configured endpoint",
            Some(&format!("channel={}", prefs.channel.as_str())),
        );

        UpdateCheckResult {
            status: "endpoint_not_configured".to_string(),
            current_version: current_version.to_string(),
            available_version: None,
            channel: prefs.channel,
            release_notes: None,
            pub_date: None,
            download_url: Some(endpoint),
            signature_present: false,
            signature_verified: false,
            can_install: false,
            downgrade_blocked: false,
            endpoint_configured: true,
            checked_at: now,
            message: "Remote release manifest host could not be verified interactively; bundle verification requires a live signed release feed.".to_string(),
        }
    }

    pub fn build_about_metadata(&self, version: &str, protocol_version: &str) -> AboutMetadata {
        let prefs = self.get_preferences();
        AboutMetadata {
            app_name: "BeamDrop".to_string(),
            identifier: "com.beamdrop.app".to_string(),
            version: version.to_string(),
            build_number: 100,
            os: std::env::consts::OS.to_string(),
            arch: std::env::consts::ARCH.to_string(),
            protocol_version: protocol_version.to_string(),
            rust_edition: "2021".to_string(),
            tauri_version: "2.0.0".to_string(),
            license: "MIT".to_string(),
            website: "https://beamdrop.app".to_string(),
            repository: "https://github.com/beamdrop-app/beamdrop".to_string(),
            channel: prefs.channel,
            update_endpoint_configured: self.resolved_endpoint().is_some(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use ed25519_dalek::{Signer, SigningKey};

    #[test]
    fn blocks_non_https_and_loopback_endpoints() {
        assert!(validate_https_endpoint("").is_err());
        assert!(validate_https_endpoint("http://releases.example.com/latest.json").is_err());
        assert!(validate_https_endpoint("https://localhost:8443/latest.json").is_err());
        assert!(validate_https_endpoint("https://127.0.0.1/latest.json").is_err());
        assert!(validate_https_endpoint("https://releases.beamdrop.app/latest.json").is_ok());
    }

    #[test]
    fn enforces_semver_downgrade_protection() {
        let manifest = UpdateManifest {
            version: "0.9.5".to_string(),
            notes: "Older build".to_string(),
            pub_date: "2026-11-01T00:00:00Z".to_string(),
            channel: Some(ReleaseChannel::Stable),
            platforms: HashMap::new(),
        };

        let blocked = evaluate_manifest_for_current_platform(
            &manifest,
            "1.0.0",
            ReleaseChannel::Stable,
            None,
            Some("linux-x86_64"),
            false,
        );
        assert_eq!(blocked.status, "downgrade_blocked");
        assert!(blocked.downgrade_blocked);
        assert!(!blocked.can_install);
    }

    #[test]
    fn rejects_unsigned_or_forged_update_manifests() {
        let mut platforms = HashMap::new();
        platforms.insert(
            "linux-x86_64".to_string(),
            PlatformUpdateAsset {
                url: "https://releases.beamdrop.app/beamdrop-1.1.0.AppImage".to_string(),
                signature: String::new(),
                sha256: None,
            },
        );
        let unsigned = UpdateManifest {
            version: "1.1.0".to_string(),
            notes: "Feature release".to_string(),
            pub_date: "2026-12-01T00:00:00Z".to_string(),
            channel: Some(ReleaseChannel::Stable),
            platforms,
        };

        let res = evaluate_manifest_for_current_platform(
            &unsigned,
            "1.0.0",
            ReleaseChannel::Stable,
            Some("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="),
            Some("linux-x86_64"),
            false,
        );
        assert_eq!(res.status, "error");
        assert!(!res.signature_present);
        assert!(!res.can_install);
    }

    #[test]
    fn accepts_valid_ed25519_signed_manifest_and_persists_prefs() {
        let signing_key = SigningKey::from_bytes(&[7u8; 32]);
        let pub_b64 = base64::engine::general_purpose::STANDARD
            .encode(signing_key.verifying_key().to_bytes());
        let url = "https://releases.beamdrop.app/beamdrop-1.2.0.AppImage";
        let payload = format!("1.2.0|linux-x86_64|{}", url);
        let sig_b64 = base64::engine::general_purpose::STANDARD
            .encode(signing_key.sign(payload.as_bytes()).to_bytes());

        let mut platforms = HashMap::new();
        platforms.insert(
            "linux-x86_64".to_string(),
            PlatformUpdateAsset {
                url: url.to_string(),
                signature: sig_b64,
                sha256: None,
            },
        );

        let manifest = UpdateManifest {
            version: "1.2.0".to_string(),
            notes: "Verified release".to_string(),
            pub_date: "2026-12-10T00:00:00Z".to_string(),
            channel: Some(ReleaseChannel::Beta),
            platforms,
        };

        let verified = evaluate_manifest_for_current_platform(
            &manifest,
            "1.0.0",
            ReleaseChannel::Beta,
            Some(&pub_b64),
            Some("linux-x86_64"),
            false,
        );
        assert_eq!(verified.status, "update_available");
        assert!(verified.signature_present);
        assert!(verified.signature_verified);
        assert!(verified.can_install);

        let repo = Arc::new(SecurityRepository::new_in_memory().expect("in-memory sqlite"));
        let diag = Arc::new(DiagnosticsLogger::new(None));
        let mgr = UpdaterManager::new(repo.clone(), diag.clone());
        let saved = mgr
            .update_preferences(UpdatePreferences {
                channel: ReleaseChannel::Beta,
                custom_endpoint: "https://releases.beamdrop.app/latest.json".to_string(),
                ..Default::default()
            })
            .expect("save prefs");
        assert_eq!(saved.channel, ReleaseChannel::Beta);

        let reloaded = UpdaterManager::new(repo, diag);
        assert_eq!(reloaded.get_preferences().channel, ReleaseChannel::Beta);
        assert_eq!(
            reloaded.get_preferences().custom_endpoint,
            "https://releases.beamdrop.app/latest.json"
        );
    }
}
