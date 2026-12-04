import React, { useEffect, useState } from 'react';
import {
  Sun,
  Moon,
  Monitor,
  Check,
  Layers,
  Folder,
  Bell,
  Shield,
  Lock,
  AlertTriangle,
  Gauge,
  Network,
  Palette,
  Info,
  Sliders,
  Sparkles,
  Keyboard,
  Accessibility,
  Terminal,
  Copy,
  Download,
  Trash2,
  RefreshCw,
  BookOpen,
  ExternalLink,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { useSettingsStore } from '../stores/settingsStore';
import { useDeviceStore } from '../stores/deviceStore';
import { useTransferStore } from '../stores/transferStore';
import { useSecurityStore } from '../stores/securityStore';
import { usePerformanceStore } from '../stores/performanceStore';
import { useAppStore } from '../stores/appStore';
import { isTauriEnvironment, tauriBridge } from '../services/tauriBridge';
import { Button, PageHeader, SettingsSection, Tabs } from '../components/ui';
import { Modal } from '../components/common/Modal';
import { ReleaseNotesModal } from '../components/common/ReleaseNotesModal';
import {
  APP_IDENTIFIER,
  APP_LICENSE,
  APP_NAME,
  APP_VERSION,
  APP_WEBSITE,
  BUILD_NUMBER,
  MIT_LICENSE_TEXT,
  OPEN_SOURCE_DEPENDENCIES,
  PROTOCOL_VERSION,
} from '../data/releaseInfo';
import type { SecurityPrivacySettings } from '../types/security';
import type { TransferPriority } from '../types/transfer';
import type {
  AboutMetadata,
  ApplicationLogEntry,
  DiagnosticsExportBundle,
  LogLevel,
  ReleaseChannel,
  ThemeMode,
  UpdateCheckResult,
  UpdatePreferences,
} from '../types/desktop';

type SettingsCategory =
  | 'general'
  | 'network'
  | 'transfers'
  | 'performance'
  | 'notifications'
  | 'security'
  | 'appearance'
  | 'diagnostics'
  | 'about';

export const Settings: React.FC = () => {
  const {
    autoStartDiscovery,
    discoveryPort,
    allowIncoming,
    updateSettings,
  } = useSettingsStore();

  const { localDevice, updateDeviceName, isLoading } = useDeviceStore();
  const { downloadDirectory, setDownloadDirectory } = useTransferStore();
  const {
    posture,
    privacySettings,
    updatePrivacySettings,
    refreshAll: refreshSecurity,
  } = useSecurityStore();
  const {
    optimizationSettings,
    updateSettings: updatePerfSettings,
    refreshAll: refreshPerformance,
    isSavingSettings,
    settingsSavedAt,
  } = usePerformanceStore();

  const {
    preferences,
    notificationSettings,
    accessibilitySettings,
    systemIntegration,
    appStatus,
    updatePreferences,
    setThemeMode,
    updateNotificationSettings,
    updateAccessibilitySettings,
    replayOnboarding,
    setShortcutsHelpOpen,
  } = useAppStore();

  const [activeCategory, setActiveCategory] = useState<SettingsCategory>('general');
  const [deviceNameInput, setDeviceNameInput] = useState(localDevice?.name || '');
  const [nameSavedNotice, setNameSavedNotice] = useState(false);
  const [portInput, setPortInput] = useState(discoveryPort.toString());
  const [dirInput, setDirInput] = useState(downloadDirectory || '~/Downloads/BeamDrop');
  const [dirSavedNotice, setDirSavedNotice] = useState(false);

  const [diagLogs, setDiagLogs] = useState<ApplicationLogEntry[]>([]);
  const [diagBundle, setDiagBundle] = useState<DiagnosticsExportBundle | null>(null);
  const [diagFilter, setDiagFilter] = useState<LogLevel | 'ALL'>('ALL');
  const [diagSearch, setDiagSearch] = useState('');
  const [diagLevel, setDiagLevel] = useState<LogLevel>('INFO');
  const [diagBusy, setDiagBusy] = useState(false);
  const [diagNotice, setDiagNotice] = useState<string | null>(null);

  const [aboutMeta, setAboutMeta] = useState<AboutMetadata | null>(null);
  const [updatePrefs, setUpdatePrefs] = useState<UpdatePreferences>({
    autoCheck: true,
    notifyWhenAvailable: true,
    autoDownload: false,
    channel: 'stable',
    customEndpoint: '',
    lastCheckedAt: null,
    dismissedVersion: null,
    lastSeenReleaseNotesVersion: null,
  });
  const [updateEndpointInput, setUpdateEndpointInput] = useState('');
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [aboutCopiedNotice, setAboutCopiedNotice] = useState<string | null>(null);
  const [isReleaseNotesOpen, setIsReleaseNotesOpen] = useState(false);
  const [licenseModalMode, setLicenseModalMode] = useState<'none' | 'mit' | 'oss'>('none');

  const isNative = isTauriEnvironment();

  const loadDiagnostics = async (levelOverride?: LogLevel | 'ALL') => {
    setDiagBusy(true);
    try {
      const targetFilter = levelOverride ?? diagFilter;
      const [logs, bundle] = await Promise.all([
        tauriBridge.getApplicationLogs(targetFilter, 250),
        tauriBridge.exportDiagnosticsBundle(),
      ]);
      setDiagLogs(logs);
      setDiagBundle(bundle);
      setDiagLevel(bundle.summary.logLevel);
    } finally {
      setDiagBusy(false);
    }
  };

  const loadAboutAndUpdater = async () => {
    try {
      const [meta, prefs] = await Promise.all([
        tauriBridge.getAboutMetadata(),
        tauriBridge.getUpdateSettings(),
      ]);
      setAboutMeta(meta);
      setUpdatePrefs(prefs);
      setUpdateEndpointInput(prefs.customEndpoint || '');
    } catch {
      // ignore fallback errors cleanly
    }
  };

  useEffect(() => {
    refreshSecurity();
    refreshPerformance();
    loadAboutAndUpdater();

    const onOpenCategory = (evt: Event) => {
      const cat = (evt as CustomEvent<string>).detail;
      if (cat === 'about' || cat === 'diagnostics' || cat === 'general') {
        setActiveCategory(cat);
      }
    };
    window.addEventListener('beamdrop:open-settings-category', onOpenCategory);
    return () => window.removeEventListener('beamdrop:open-settings-category', onOpenCategory);
  }, [refreshSecurity, refreshPerformance]);

  useEffect(() => {
    if (activeCategory === 'diagnostics') {
      loadDiagnostics();
    } else if (activeCategory === 'about') {
      loadAboutAndUpdater();
    }
  }, [activeCategory]);

  useEffect(() => {
    if (localDevice?.name) {
      setDeviceNameInput(localDevice.name);
    }
  }, [localDevice?.name]);

  useEffect(() => {
    if (downloadDirectory) {
      setDirInput(downloadDirectory);
    }
  }, [downloadDirectory]);

  const handlePrivacyToggle = async (patch: Partial<SecurityPrivacySettings>) => {
    const base: SecurityPrivacySettings = privacySettings || {
      hideDeviceName: false,
      discoveryEnabled: autoStartDiscovery,
      allowIncomingPairing: true,
      requireTransferApproval: true,
      autoAcceptFromTrusted: false,
      strictIdentityPinning: true,
      downloadDirectory: downloadDirectory || '~/Downloads/BeamDrop',
      notificationsEnabled: notificationSettings.enabled,
    };

    const next: SecurityPrivacySettings = { ...base, ...patch };
    if (next.requireTransferApproval) {
      next.autoAcceptFromTrusted = false;
    }
    await updatePrivacySettings(next);
  };

  const handleSaveDeviceName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deviceNameInput.trim()) return;
    const success = await updateDeviceName(deviceNameInput.trim());
    if (success) {
      setNameSavedNotice(true);
      setTimeout(() => setNameSavedNotice(false), 2000);
    }
  };

  const handleSaveDownloadDir = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dirInput.trim()) return;
    await setDownloadDirectory(dirInput.trim());
    await handlePrivacyToggle({ downloadDirectory: dirInput.trim() });
    setDirSavedNotice(true);
    setTimeout(() => setDirSavedNotice(false), 2000);
  };

  const handlePortChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setPortInput(val);
    const parsed = parseInt(val, 10);
    if (!isNaN(parsed) && parsed > 0 && parsed <= 65535) {
      updateSettings({ discoveryPort: parsed });
    }
  };

  const handleToggleMasterNotifications = async (checked: boolean) => {
    await updateNotificationSettings({ enabled: checked });
    await handlePrivacyToggle({ notificationsEnabled: checked });
    if (
      checked &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      Notification.requestPermission().catch(() => undefined);
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Application Preferences"
        description="Configure identity, network discovery, storage, performance optimization, notifications, privacy policies, and desktop integration."
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Sparkles className="w-3.5 h-3.5 text-cyan-500" />}
            onClick={replayOnboarding}
          >
            Replay Setup Wizard
          </Button>
        }
      />

      {/* Category Navigation Tabs */}
      <Tabs
        ariaLabel="Settings categories"
        activeId={activeCategory}
        onChange={(id) => setActiveCategory(id as SettingsCategory)}
        tabs={[
          { id: 'general', label: 'General', icon: <Sliders className="w-3.5 h-3.5" /> },
          { id: 'network', label: 'Network', icon: <Network className="w-3.5 h-3.5" /> },
          { id: 'transfers', label: 'Transfers', icon: <Folder className="w-3.5 h-3.5" /> },
          { id: 'performance', label: 'Performance', icon: <Gauge className="w-3.5 h-3.5" /> },
          { id: 'notifications', label: 'Notifications', icon: <Bell className="w-3.5 h-3.5" /> },
          { id: 'security', label: 'Security & Privacy', icon: <Shield className="w-3.5 h-3.5" /> },
          { id: 'appearance', label: 'Appearance', icon: <Palette className="w-3.5 h-3.5" /> },
          { id: 'diagnostics', label: 'Diagnostics', icon: <Terminal className="w-3.5 h-3.5" /> },
          { id: 'about', label: 'About', icon: <Info className="w-3.5 h-3.5" /> },
        ]}
      />

      {/* 1. General */}
      {activeCategory === 'general' && (
        <div className="space-y-6">
          <SettingsSection
            title="Device Identity"
            description="Customize how this device advertises itself on the local network."
          >
            <form onSubmit={handleSaveDeviceName} className="space-y-3">
              <div className="max-w-md">
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Device Broadcast Alias
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={deviceNameInput}
                    onChange={(e) => setDeviceNameInput(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                    maxLength={48}
                  />
                  <Button
                    type="submit"
                    disabled={isLoading || !deviceNameInput.trim() || deviceNameInput === localDevice?.name}
                  >
                    {isLoading ? 'Saving...' : 'Update'}
                  </Button>
                </div>
                {nameSavedNotice && (
                  <p className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 mt-1.5 font-medium">
                    <Check className="w-3.5 h-3.5" />
                    Updated and re-advertised across mDNS!
                  </p>
                )}
              </div>

              <div className="text-[11px] text-neutral-500 space-y-0.5">
                <p>
                  • Persistent Device UUID:{' '}
                  <span className="font-mono text-neutral-700 dark:text-neutral-300">
                    {localDevice?.id}
                  </span>
                </p>
                <p>
                  • Operating System:{' '}
                  <span className="font-mono text-neutral-700 dark:text-neutral-300">
                    {localDevice?.platform}
                  </span>
                </p>
                {posture && (
                  <p>
                    • Identity Key Fingerprint:{' '}
                    <span className="font-mono text-neutral-700 dark:text-neutral-300">
                      {posture.fingerprint} (v{posture.keyVersion})
                    </span>
                  </p>
                )}
              </div>
            </form>
          </SettingsSection>

          <SettingsSection
            title="Desktop Lifecycle & System Tray"
            description="Control window minimization, system tray persistence, and startup defaults."
          >
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Interface Language
                  </span>
                  <span className="text-neutral-500">
                    Preferred locale for interface labels and formatting.
                  </span>
                </div>
                <select
                  aria-label="Interface language"
                  value={preferences.language}
                  onChange={(e) => updatePreferences({ language: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                >
                  <option value="en">English (en)</option>
                  <option value="es">Español (es)</option>
                  <option value="fr">Français (fr)</option>
                  <option value="de">Deutsch (de)</option>
                  <option value="ja">日本語 (ja)</option>
                </select>
              </div>

              <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Show System Tray Icon
                  </span>
                  <span className="text-neutral-500">
                    Keep BeamDrop status and quick actions accessible in the OS menu bar / tray.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.showTrayIcon}
                  onChange={(e) => updatePreferences({ showTrayIcon: e.target.checked })}
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>

              <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Minimize to Tray on Close
                  </span>
                  <span className="text-neutral-500">
                    Hide main window to tray when closed so ongoing transfers continue until app quit.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.minimizeToTrayOnClose}
                  onChange={(e) => updatePreferences({ minimizeToTrayOnClose: e.target.checked })}
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>

              <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Minimize to Tray on Window Minimize
                  </span>
                  <span className="text-neutral-500">
                    Send window directly to the tray when clicking the window minimize button.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.minimizeToTrayOnMinimize}
                  onChange={(e) =>
                    updatePreferences({ minimizeToTrayOnMinimize: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>

              <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Launch Minimized to Tray
                  </span>
                  <span className="text-neutral-500">
                    Start hidden in the background tray when opened.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.launchMinimized}
                  onChange={(e) => updatePreferences({ launchMinimized: e.target.checked })}
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>

              <label className="flex items-center justify-between py-2 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Launch on OS Login Preference
                  </span>
                  <span className="text-neutral-500">
                    Record autostart preference for desktop startup integration.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.launchOnStartup}
                  onChange={(e) => updatePreferences({ launchOnStartup: e.target.checked })}
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>
            </div>
          </SettingsSection>
        </div>
      )}

      {/* 2. Network */}
      {activeCategory === 'network' && (
        <SettingsSection
          title="Network & Local Discovery"
          description="mDNS multicast and local TCP/WebSocket listening configuration."
          icon={<Network className="w-4 h-4 text-cyan-500" />}
        >
          <div className="space-y-3 max-w-2xl text-xs">
            <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
              <div>
                <span className="font-medium text-neutral-900 dark:text-white block">
                  Auto-Start Discovery
                </span>
                <span className="text-neutral-500">
                  Automatically listen for nearby devices upon application launch.
                </span>
              </div>
              <input
                type="checkbox"
                checked={autoStartDiscovery}
                onChange={(e) => updateSettings({ autoStartDiscovery: e.target.checked })}
                className="w-4 h-4 rounded text-neutral-900"
              />
            </label>

            <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
              <div>
                <span className="font-medium text-neutral-900 dark:text-white block">
                  Allow Incoming Transfers
                </span>
                <span className="text-neutral-500">
                  Permit compatible peers on this Wi-Fi network to request file &amp; folder sends.
                </span>
              </div>
              <input
                type="checkbox"
                checked={allowIncoming}
                onChange={(e) => updateSettings({ allowIncoming: e.target.checked })}
                className="w-4 h-4 rounded text-neutral-900"
              />
            </label>

            <div className="flex items-center justify-between py-2">
              <div>
                <span className="font-medium text-neutral-900 dark:text-white block">
                  Default Socket Port
                </span>
                <span className="text-neutral-500">
                  Standard BeamDrop / LocalSend port is 53317.
                </span>
              </div>
              <input
                type="number"
                value={portInput}
                onChange={handlePortChange}
                min="1024"
                max="65535"
                className="w-24 px-2 py-1 text-xs font-mono tabular-nums rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
              />
            </div>
          </div>
        </SettingsSection>
      )}

      {/* 3. Transfers */}
      {activeCategory === 'transfers' && (
        <div className="space-y-6">
          <SettingsSection
            title="Received Files & Folders Location"
            description="Incoming files and directory trees are written atomically via .part files inside your containment sandbox."
            icon={<Folder className="w-4 h-4 text-amber-500" />}
          >
            <form onSubmit={handleSaveDownloadDir} className="max-w-lg space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={dirInput}
                  onChange={(e) => setDirInput(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                />
                <Button
                  type="submit"
                  disabled={!dirInput.trim() || dirInput === downloadDirectory}
                >
                  Apply
                </Button>
              </div>
              {dirSavedNotice && (
                <p className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  <Check className="w-3.5 h-3.5" />
                  Save directory updated!
                </p>
              )}
            </form>
          </SettingsSection>

          <SettingsSection
            title="Background Queue Behavior"
            description="Manage how transfers behave while BeamDrop runs minimized in the system tray."
          >
            <label className="flex items-center justify-between py-2 text-xs cursor-pointer">
              <div>
                <span className="font-medium text-neutral-900 dark:text-white block">
                  Continue Transfers While Window Hidden
                </span>
                <span className="text-neutral-500">
                  Allow queued and active transfers to finish smoothly while BeamDrop stays open in the tray.
                </span>
              </div>
              <input
                type="checkbox"
                checked={preferences.continueTransfersInBackground}
                onChange={(e) => {
                  updatePreferences({ continueTransfersInBackground: e.target.checked });
                  updatePerfSettings({ continueInBackground: e.target.checked });
                }}
                className="w-4 h-4 rounded text-neutral-900"
              />
            </label>
          </SettingsSection>
        </div>
      )}

      {/* 4. Performance */}
      {activeCategory === 'performance' && (
        <SettingsSection
          title="Performance & Transfer Optimization"
          description="Tune concurrency slots, adaptive chunk sizing, throughput graph telemetry, auto-retry limits, and background persistence."
          icon={<Gauge className="w-4 h-4 text-cyan-500" />}
          badge={
            settingsSavedAt && !isSavingSettings ? (
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                Saved
              </span>
            ) : undefined
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                <span className="font-medium text-neutral-900 dark:text-white block">
                  Max Simultaneous Transfers
                </span>
                <span className="text-neutral-500">Bounded transfer job slots (1–16).</span>
              </div>
              <input
                type="number"
                min={1}
                max={16}
                value={optimizationSettings.maxConcurrentTransfers}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!Number.isNaN(v))
                    updatePerfSettings({ maxConcurrentTransfers: Math.max(1, Math.min(16, v)) });
                }}
                className="w-20 px-2 py-1 font-mono tabular-nums rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
              />
            </div>

            <div className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                <span className="font-medium text-neutral-900 dark:text-white block">
                  Max Simultaneous File Ops
                </span>
                <span className="text-neutral-500">Concurrent disk readers/writers (1–16).</span>
              </div>
              <input
                type="number"
                min={1}
                max={16}
                value={optimizationSettings.maxConcurrentFileOps}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!Number.isNaN(v))
                    updatePerfSettings({ maxConcurrentFileOps: Math.max(1, Math.min(16, v)) });
                }}
                className="w-20 px-2 py-1 font-mono tabular-nums rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
              />
            </div>

            <div className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                <span className="font-medium text-neutral-900 dark:text-white block">
                  Default Transfer Priority
                </span>
                <span className="text-neutral-500">Priority assigned to new transfers.</span>
              </div>
              <select
                aria-label="Default transfer priority"
                value={optimizationSettings.defaultPriority}
                onChange={(e) =>
                  updatePerfSettings({ defaultPriority: e.target.value as TransferPriority })
                }
                className="px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
              >
                <option value="high">High</option>
                <option value="normal">Normal</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                <span className="font-medium text-neutral-900 dark:text-white block">
                  Default Chunk Size (Advanced)
                </span>
                <span className="text-neutral-500">Base chunk window between 64 KB and 4096 KB.</span>
              </div>
              <select
                aria-label="Default chunk size"
                value={optimizationSettings.defaultChunkSizeKb}
                onChange={(e) =>
                  updatePerfSettings({ defaultChunkSizeKb: parseInt(e.target.value, 10) })
                }
                className="px-2.5 py-1 font-mono tabular-nums rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
              >
                <option value={64}>64 KB</option>
                <option value={128}>128 KB</option>
                <option value={256}>256 KB (Default)</option>
                <option value={512}>512 KB</option>
                <option value={1024}>1024 KB (1 MB)</option>
                <option value={2048}>2048 KB (2 MB)</option>
                <option value={4096}>4096 KB (4 MB)</option>
              </select>
            </div>
          </div>

          <div className="space-y-3 text-xs pt-1">
            <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
              <div>
                <span className="font-medium text-neutral-900 dark:text-white block">
                  Enable Adaptive Chunk Sizing
                </span>
                <span className="text-neutral-500">
                  Dynamically scales chunk sizes between 64 KB and 4 MB based on LAN throughput and retries.
                </span>
              </div>
              <input
                type="checkbox"
                checked={optimizationSettings.adaptiveChunkingEnabled}
                onChange={(e) => updatePerfSettings({ adaptiveChunkingEnabled: e.target.checked })}
                className="w-4 h-4 rounded text-neutral-900"
              />
            </label>

            <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
              <div>
                <span className="font-medium text-neutral-900 dark:text-white block">
                  Enable Real-Time Performance Graph
                </span>
                <span className="text-neutral-500">
                  Render live upload/download speed curves inside the Transfers view.
                </span>
              </div>
              <input
                type="checkbox"
                checked={optimizationSettings.performanceGraphEnabled}
                onChange={(e) => updatePerfSettings({ performanceGraphEnabled: e.target.checked })}
                className="w-4 h-4 rounded text-neutral-900"
              />
            </label>

            <div className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                <span className="font-medium text-neutral-900 dark:text-white block">
                  Automatic Retry on Interrupted Transfers
                </span>
                <span className="text-neutral-500">
                  Retry interrupted streams up to configured limit before marking failed.
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 font-mono tabular-nums text-[11px] text-neutral-500">
                  <span>Max:</span>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    disabled={!optimizationSettings.autoRetryEnabled}
                    value={optimizationSettings.maxRetries}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      if (!Number.isNaN(v))
                        updatePerfSettings({ maxRetries: Math.max(0, Math.min(10, v)) });
                    }}
                    className="w-14 px-2 py-0.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white disabled:opacity-40"
                  />
                </div>
                <input
                  type="checkbox"
                  checked={optimizationSettings.autoRetryEnabled}
                  onChange={(e) => updatePerfSettings({ autoRetryEnabled: e.target.checked })}
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </div>
            </div>

            <label className="flex items-center justify-between py-2 cursor-pointer">
              <div>
                <span className="font-medium text-neutral-900 dark:text-white block">
                  Continue Transfers in Background
                </span>
                <span className="text-neutral-500">
                  Keep active transfers running cleanly while the window is minimized to tray.
                </span>
              </div>
              <input
                type="checkbox"
                checked={optimizationSettings.continueInBackground}
                onChange={(e) => updatePerfSettings({ continueInBackground: e.target.checked })}
                className="w-4 h-4 rounded text-neutral-900"
              />
            </label>
          </div>
        </SettingsSection>
      )}

      {/* 5. Notifications */}
      {activeCategory === 'notifications' && (
        <SettingsSection
          title="Desktop Notification Categories"
          description="Choose which events appear in the notification inbox, desktop alerts, and status indicators."
          icon={<Bell className="w-4 h-4 text-cyan-500" />}
        >
          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
              <div>
                <span className="font-semibold text-neutral-900 dark:text-white block">
                  Enable Desktop Notifications (Master Switch)
                </span>
                <span className="text-neutral-500">
                  Disable to silence all popup alerts across BeamDrop.
                </span>
              </div>
              <input
                type="checkbox"
                checked={notificationSettings.enabled}
                onChange={(e) => handleToggleMasterNotifications(e.target.checked)}
                className="w-4 h-4 rounded text-neutral-900"
              />
            </label>

            {[
              {
                key: 'incomingTransfer' as const,
                title: 'Incoming Transfer Requests',
                desc: 'Prompt when a peer proposes sending files or folders to this device.',
              },
              {
                key: 'transferStarted' as const,
                title: 'Transfer Started',
                desc: 'Notify when queued sends begin streaming over the network.',
              },
              {
                key: 'transferCompleted' as const,
                title: 'Transfer Completed',
                desc: 'Confirm completion with verified SHA-256 checksums and folder shortcut.',
              },
              {
                key: 'transferFailed' as const,
                title: 'Transfer Failed / Interrupted',
                desc: 'Alert immediately if a socket disconnects or file verification fails.',
              },
              {
                key: 'deviceConnection' as const,
                title: 'Device Paired & Connected',
                desc: 'Notify when trusted devices establish or drop an authenticated channel.',
              },
              {
                key: 'deviceDiscovery' as const,
                title: 'Device Discovered on LAN',
                desc: 'Alert when a new compatible BeamDrop or Android peer joins Wi-Fi.',
              },
              {
                key: 'securityAlerts' as const,
                title: 'Security & Key Pinning Warnings',
                desc: 'High-priority warnings for key mismatches or rejected pairing attempts.',
              },
              {
                key: 'soundEnabled' as const,
                title: 'Notification Sound Cue',
                desc: 'Play a subtle chime when important transfer notifications arrive.',
              },
            ].map((row) => (
              <label
                key={row.key}
                className={`flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 last:border-b-0 ${
                  notificationSettings.enabled ? 'cursor-pointer' : 'opacity-50 pointer-events-none'
                }`}
              >
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    {row.title}
                  </span>
                  <span className="text-neutral-500">{row.desc}</span>
                </div>
                <input
                  type="checkbox"
                  disabled={!notificationSettings.enabled}
                  checked={notificationSettings[row.key]}
                  onChange={(e) =>
                    updateNotificationSettings({ [row.key]: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>
            ))}
          </div>
        </SettingsSection>
      )}

      {/* 6. Security & Privacy */}
      {activeCategory === 'security' && (
        <div className="space-y-6">
          <SettingsSection
            title="Privacy & Security Controls"
            description="Control LAN visibility, incoming pairing authorization, key pinning, and transfer approval policies."
            icon={<Shield className="w-4 h-4 text-emerald-500" />}
            badge={
              posture ? (
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                  {posture.activeVerifiedSessions > 0
                    ? `${posture.activeVerifiedSessions} Verified E2EE`
                    : 'Standby (E2EE Ready)'}
                </span>
              ) : undefined
            }
          >
            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Hide Device Name in LAN Discovery
                  </span>
                  <span className="text-neutral-500">
                    Broadcast an anonymized peer alias (&ldquo;BeamDrop Peer XXXX&rdquo;) until authenticated.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={privacySettings?.hideDeviceName ?? false}
                  onChange={(e) => handlePrivacyToggle({ hideDeviceName: e.target.checked })}
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>

              <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Enable Local Device Discovery (mDNS)
                  </span>
                  <span className="text-neutral-500">
                    Advertise presence and listen for peers on your local Wi-Fi network.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={privacySettings?.discoveryEnabled ?? true}
                  onChange={(e) => handlePrivacyToggle({ discoveryEnabled: e.target.checked })}
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>

              <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Allow New Incoming Pairing Requests
                  </span>
                  <span className="text-neutral-500">
                    Disable temporarily when in untrusted public networks to block new QR pairing attempts.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={privacySettings?.allowIncomingPairing ?? true}
                  onChange={(e) => handlePrivacyToggle({ allowIncomingPairing: e.target.checked })}
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>

              <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Require Explicit Transfer Approval
                  </span>
                  <span className="text-neutral-500">
                    Always prompt before accepting incoming files or folders (Recommended).
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={privacySettings?.requireTransferApproval ?? true}
                  onChange={(e) =>
                    handlePrivacyToggle({ requireTransferApproval: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>

              <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Auto-Accept Transfers from Verified Trusted Devices
                  </span>
                  <span className="text-neutral-500">
                    Opt-in convenience setting; only permitted when manual approval is turned off.
                  </span>
                </div>
                <input
                  type="checkbox"
                  disabled={privacySettings?.requireTransferApproval ?? true}
                  checked={privacySettings?.autoAcceptFromTrusted ?? false}
                  onChange={(e) =>
                    handlePrivacyToggle({ autoAcceptFromTrusted: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-neutral-900 disabled:opacity-40"
                />
              </label>

              <label className="flex items-center justify-between py-2 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Strict Peer Identity Pinning
                  </span>
                  <span className="text-neutral-500">
                    Block connections automatically if a trusted device&rsquo;s Ed25519 key changes unexpectedly.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={privacySettings?.strictIdentityPinning ?? true}
                  onChange={(e) =>
                    handlePrivacyToggle({ strictIdentityPinning: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>
            </div>

            {privacySettings?.autoAcceptFromTrusted && (
              <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 flex items-start gap-2 text-[11px] text-amber-700 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Auto-accept is active for verified trusted devices. Any previously paired peer can
                  push files to your download directory without a prompt until revoked.
                </span>
              </div>
            )}
          </SettingsSection>

          <SettingsSection
            title="Cryptographic Security Specifications"
            description="End-to-end encryption primitives shared across BeamDrop Desktop & Android."
            icon={<Lock className="w-4 h-4 text-emerald-500" />}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-neutral-500">
              <div className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/60 dark:border-neutral-800 space-y-1">
                <span className="font-medium text-neutral-900 dark:text-white block">
                  Authenticated Key Exchange
                </span>
                <p>Ed25519 long-term identity authentication + ephemeral X25519 ECDH + HKDF-SHA256.</p>
              </div>
              <div className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/60 dark:border-neutral-800 space-y-1">
                <span className="font-medium text-neutral-900 dark:text-white block">
                  AEAD Encrypted Transport
                </span>
                <p>ChaCha20-Poly1305 / AES-256-GCM with monotonic nonces and +-120s replay guards.</p>
              </div>
              <div className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/60 dark:border-neutral-800 space-y-1">
                <span className="font-medium text-neutral-900 dark:text-white block">
                  OS Keyring Custody
                </span>
                <p>
                  {posture?.secureStorage.available
                    ? `Active via ${posture.secureStorage.backendName}.`
                    : 'Plaintext disk storage is disabled; ephemeral RAM key active outside native keyring.'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/60 dark:border-neutral-800 space-y-1">
                <span className="font-medium text-neutral-900 dark:text-white block">
                  Zero Cloud Architecture
                </span>
                <p>No telemetry, no external servers. SQLite stores public peer metadata only.</p>
              </div>
            </div>
          </SettingsSection>
        </div>
      )}

      {/* 7. Appearance & Accessibility */}
      {activeCategory === 'appearance' && (
        <div className="space-y-6">
          <SettingsSection
            title="Theme & Interface Scale"
            description="Choose Light, Dark, or follow your Operating System theme preference cleanly."
            icon={<Palette className="w-4 h-4 text-cyan-500" />}
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 max-w-lg gap-3">
              {(
                [
                  { id: 'dark' as ThemeMode, label: 'Dark Theme', icon: <Moon className="w-4 h-4 text-cyan-400" /> },
                  { id: 'light' as ThemeMode, label: 'Light Theme', icon: <Sun className="w-4 h-4 text-amber-500" /> },
                  { id: 'system' as ThemeMode, label: 'Follow System', icon: <Monitor className="w-4 h-4 text-neutral-500" /> },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setThemeMode(opt.id)}
                  className={`p-3 rounded-lg border text-left transition-all flex items-center justify-between ${
                    preferences.theme === opt.id
                      ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-100 dark:bg-neutral-800'
                      : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-300'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-neutral-900 dark:text-white">
                    {opt.icon}
                    <span>{opt.label}</span>
                  </div>
                  {preferences.theme === opt.id && (
                    <Check className="w-4 h-4 text-neutral-900 dark:text-white" />
                  )}
                </button>
              ))}
            </div>

            <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 max-w-lg text-xs">
              <div>
                <span className="font-medium text-neutral-900 dark:text-white block">
                  UI Text &amp; Layout Scale
                </span>
                <span className="text-neutral-500">
                  Current multiplier: <span className="font-mono">{preferences.uiScale.toFixed(2)}x</span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                {[0.9, 1.0, 1.1, 1.2].map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => updatePreferences({ uiScale: scale })}
                    className={`px-2.5 py-1 rounded-md font-mono text-xs border ${
                      Math.abs(preferences.uiScale - scale) < 0.01
                        ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                        : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
                    }`}
                  >
                    {Math.round(scale * 100)}%
                  </button>
                ))}
              </div>
            </div>
          </SettingsSection>

          <SettingsSection
            title="Accessibility & Keyboard Navigation"
            description="Adjust motion, contrast, keyboard shortcut hints, and screen reader live announcements."
            icon={<Accessibility className="w-4 h-4 text-emerald-500" />}
          >
            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Reduced Motion
                  </span>
                  <span className="text-neutral-500">
                    Disable animations and smooth transitions throughout the interface.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={accessibilitySettings.reducedMotion}
                  onChange={(e) =>
                    updateAccessibilitySettings({ reducedMotion: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>

              <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    High Contrast Borders &amp; Focus Rings
                  </span>
                  <span className="text-neutral-500">
                    Strengthen surface boundaries and active focus indicators for low-vision clarity.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={accessibilitySettings.highContrast}
                  onChange={(e) =>
                    updateAccessibilitySettings({ highContrast: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>

              <label className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Display Keyboard Shortcut Hints
                  </span>
                  <span className="text-neutral-500">
                    Show platform shortcut badges inside sidebar items and search bars.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={accessibilitySettings.keyboardHints}
                  onChange={(e) =>
                    updateAccessibilitySettings({ keyboardHints: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>

              <label className="flex items-center justify-between py-2 cursor-pointer">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Screen Reader Live Region Announcements
                  </span>
                  <span className="text-neutral-500">
                    Announce transfer completions, failures, and alerts to assistive technologies.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={accessibilitySettings.screenReaderAnnouncements}
                  onChange={(e) =>
                    updateAccessibilitySettings({
                      screenReaderAnnouncements: e.target.checked,
                    })
                  }
                  className="w-4 h-4 rounded text-neutral-900"
                />
              </label>
            </div>
          </SettingsSection>
        </div>
      )}

      {/* 8. About & Updates */}
      {activeCategory === 'about' && (
        <div className="space-y-6">
          <SettingsSection
            title="About BeamDrop"
            description="Application identity, runtime versions, open-source licensing, and diagnostics."
            icon={<Layers className="w-4 h-4 text-cyan-500" />}
          >
            <div className="flex items-center gap-4 pb-4 border-b border-neutral-100 dark:border-neutral-800">
              <div className="w-12 h-12 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-black flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src="/assets/aistudio/Icon_Wifi_3b0d4cd9.png"
                  alt="BeamDrop application icon"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                  {aboutMeta?.appName || APP_NAME}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 font-mono tabular-nums mt-0.5">
                  <span>v{aboutMeta?.version || appStatus?.version || APP_VERSION}</span>
                  <span aria-hidden="true">·</span>
                  <span>Build #{aboutMeta?.buildNumber || BUILD_NUMBER}</span>
                  <span aria-hidden="true">·</span>
                  <span>{aboutMeta?.identifier || APP_IDENTIFIER}</span>
                </div>
              </div>
            </div>

            <dl className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-neutral-500">Version &amp; Release Channel</dt>
                <dd className="font-mono tabular-nums text-neutral-900 dark:text-white">
                  {aboutMeta?.version || APP_VERSION} ({updatePrefs.channel})
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-neutral-500">Operating System &amp; Architecture</dt>
                <dd className="font-mono text-neutral-900 dark:text-white">
                  {aboutMeta?.os || appStatus?.platform || 'desktop'} / {aboutMeta?.arch || appStatus?.arch || 'x86_64'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-neutral-500">Wire Protocol Version</dt>
                <dd className="font-mono text-neutral-900 dark:text-white">
                  {aboutMeta?.protocolVersion || appStatus?.protocolVersion || PROTOCOL_VERSION}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-neutral-500">Desktop Runtime &amp; Rust Edition</dt>
                <dd className="font-mono text-neutral-900 dark:text-white">
                  {isNative
                    ? `Tauri ${aboutMeta?.tauriVersion || '2.0.0'} / Rust ${aboutMeta?.rustEdition || '2021'}`
                    : `Web Preview (Tauri ${aboutMeta?.tauriVersion || '2.0.0'} target)`}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-neutral-500">System Tray &amp; Native Notifications</dt>
                <dd className="text-neutral-900 dark:text-white">
                  {systemIntegration?.systemTraySupported
                    ? 'Native OS Integration Active'
                    : 'Browser Fallback Preview'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-neutral-500">Software License</dt>
                <dd className="font-mono text-neutral-900 dark:text-white">
                  {aboutMeta?.license || APP_LICENSE}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-neutral-500">Update Status</dt>
                <dd className="text-neutral-900 dark:text-white">
                  {updateResult
                    ? updateResult.status === 'update_available'
                      ? `Update ${updateResult.availableVersion} available`
                      : updateResult.status === 'up_to_date'
                        ? 'Up to date'
                        : updateResult.endpointConfigured
                          ? 'Configured endpoint reachable check pending'
                          : 'No remote update feed configured'
                    : updatePrefs.customEndpoint
                      ? 'HTTPS endpoint configured'
                      : 'No remote update feed configured'}
                </dd>
              </div>
            </dl>

            <div className="pt-3 flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${checkingUpdates ? 'animate-spin' : ''}`} />}
                disabled={checkingUpdates}
                onClick={async () => {
                  setCheckingUpdates(true);
                  setUpdateError(null);
                  try {
                    const res = await tauriBridge.checkForUpdates();
                    setUpdateResult(res);
                  } catch (err) {
                    setUpdateError(err instanceof Error ? err.message : String(err));
                  } finally {
                    setCheckingUpdates(false);
                  }
                }}
              >
                {checkingUpdates ? 'Checking...' : 'Check for Updates'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<BookOpen className="w-3.5 h-3.5" />}
                onClick={() => setIsReleaseNotesOpen(true)}
              >
                Release Notes
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Copy className="w-3.5 h-3.5" />}
                onClick={async () => {
                  const bundle = await tauriBridge.exportDiagnosticsBundle();
                  if (navigator.clipboard) {
                    await navigator.clipboard.writeText(JSON.stringify(bundle.summary, null, 2));
                    setAboutCopiedNotice('Sanitized diagnostic summary copied.');
                    setTimeout(() => setAboutCopiedNotice(null), 2500);
                  }
                }}
              >
                Copy Diagnostic Info
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Scale className="w-3.5 h-3.5" />}
                onClick={() => setLicenseModalMode('mit')}
              >
                View License
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setLicenseModalMode('oss')}
              >
                Third-Party Licenses
              </Button>
              <a
                href={aboutMeta?.website || APP_WEBSITE}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
              >
                <span>Project Website</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<Keyboard className="w-3.5 h-3.5" />}
                onClick={() => setShortcutsHelpOpen(true)}
              >
                Shortcuts
              </Button>
            </div>

            {aboutCopiedNotice && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium pt-2">
                {aboutCopiedNotice}
              </p>
            )}
          </SettingsSection>

          <SettingsSection
            title="Software Updates & Release Channels"
            description="Signed update verification requires HTTPS release endpoints and valid cryptographic signatures."
            icon={<ShieldCheck className="w-4 h-4 text-emerald-500" />}
          >
            <div className="space-y-4 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-neutral-100 dark:border-neutral-800">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white block">
                    Release Channel
                  </span>
                  <span className="text-neutral-500">
                    Stable is recommended for everyday transfers; Development builds may be unstable.
                  </span>
                </div>
                <select
                  aria-label="Release Channel"
                  value={updatePrefs.channel}
                  onChange={async (e) => {
                    setUpdateError(null);
                    const next = await tauriBridge.updateUpdateSettings({
                      ...updatePrefs,
                      channel: e.target.value as ReleaseChannel,
                    });
                    setUpdatePrefs(next);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                >
                  <option value="stable">Stable (Default)</option>
                  <option value="beta">Beta (Early Testing)</option>
                  <option value="development">Development (Unstable)</option>
                </select>
              </div>

              {updatePrefs.channel === 'development' && (
                <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Development channel selected. Unreleased builds are intended for testing only and remain disabled unless explicitly enabled here.
                  </span>
                </div>
              )}

              <div className="space-y-1.5 pb-3 border-b border-neutral-100 dark:border-neutral-800">
                <label
                  htmlFor="updater-endpoint-input"
                  className="font-medium text-neutral-900 dark:text-white block"
                >
                  Update Metadata Endpoint (HTTPS)
                </label>
                <div className="flex gap-2 max-w-xl">
                  <input
                    id="updater-endpoint-input"
                    type="url"
                    value={updateEndpointInput}
                    onChange={(e) => setUpdateEndpointInput(e.target.value)}
                    placeholder="https://releases.beamdrop.app/latest.json (unconfigured by default)"
                    className="flex-1 px-3 py-1.5 font-mono text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      setUpdateError(null);
                      try {
                        const next = await tauriBridge.updateUpdateSettings({
                          ...updatePrefs,
                          customEndpoint: updateEndpointInput,
                        });
                        setUpdatePrefs(next);
                        setAboutCopiedNotice('Update endpoint preferences saved.');
                        setTimeout(() => setAboutCopiedNotice(null), 2500);
                      } catch (err) {
                        setUpdateError(err instanceof Error ? err.message : String(err));
                      }
                    }}
                  >
                    Save Endpoint
                  </Button>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Leave blank if you prefer manual installer verification. Plain HTTP endpoints and unsigned payloads are always rejected.
                </p>
              </div>

              {[
                {
                  key: 'autoCheck' as const,
                  title: 'Automatically Check for Updates',
                  desc: 'Periodically query the configured HTTPS release feed when connected.',
                },
                {
                  key: 'notifyWhenAvailable' as const,
                  title: 'Notify When a Signed Update Is Available',
                  desc: 'Show a release notification with changelog summary before downloading.',
                },
                {
                  key: 'autoDownload' as const,
                  title: 'Download Verified Updates in Background',
                  desc: 'Pre-stage cryptographically signed packages while awaiting user install confirmation.',
                },
              ].map((toggle) => (
                <label
                  key={toggle.key}
                  className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800 last:border-b-0 cursor-pointer"
                >
                  <div>
                    <span className="font-medium text-neutral-900 dark:text-white block">
                      {toggle.title}
                    </span>
                    <span className="text-neutral-500">{toggle.desc}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={updatePrefs[toggle.key]}
                    onChange={async (e) => {
                      const next = await tauriBridge.updateUpdateSettings({
                        ...updatePrefs,
                        [toggle.key]: e.target.checked,
                      });
                      setUpdatePrefs(next);
                    }}
                    className="w-4 h-4 rounded text-neutral-900"
                  />
                </label>
              ))}

              {updateError && (
                <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400">
                  {updateError}
                </div>
              )}

              {updateResult && (
                <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/50 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-neutral-900 dark:text-white">
                      Latest Update Check Result
                    </span>
                    <span className="font-mono text-[11px] text-neutral-500">
                      {new Date(updateResult.checkedAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-neutral-600 dark:text-neutral-300">{updateResult.message}</p>
                </div>
              )}
            </div>
          </SettingsSection>
        </div>
      )}

      {/* 9. Diagnostics & Logs */}
      {activeCategory === 'diagnostics' && (
        <div className="space-y-6">
          <SettingsSection
            title="Diagnostics & Structured Logs"
            description="Inspect local runtime logs (with automatic redaction of keys and tokens), adjust verbosity, or export a sanitized bundle."
            icon={<Terminal className="w-4 h-4 text-cyan-500" />}
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/50">
                <span className="text-neutral-500 block">Runtime OS / Arch</span>
                <span className="font-mono font-medium text-neutral-900 dark:text-white mt-0.5 block">
                  {diagBundle?.summary.os || (isNative ? 'native' : 'web')} / {diagBundle?.summary.arch || 'js'}
                </span>
              </div>
              <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/50">
                <span className="text-neutral-500 block">Buffered Entries</span>
                <span className="font-mono font-medium text-neutral-900 dark:text-white mt-0.5 block">
                  {diagBundle?.summary.bufferedEntries ?? diagLogs.length}
                </span>
              </div>
              <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/50">
                <span className="text-neutral-500 block">Identity Pinning</span>
                <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                  {diagBundle?.summary.strictIdentityPinning ? 'Enforced' : 'Standard'}
                </span>
              </div>
              <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/50">
                <span className="text-neutral-500 block">Active Peers / Transfers</span>
                <span className="font-mono font-medium text-neutral-900 dark:text-white mt-0.5 block">
                  {diagBundle?.summary.activeConnections ?? 0} / {diagBundle?.summary.activeTransfers ?? 0}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="text-neutral-500 font-medium" htmlFor="diag-log-level">
                  Log Level:
                </label>
                <select
                  id="diag-log-level"
                  value={diagLevel}
                  onChange={async (e) => {
                    const next = e.target.value as LogLevel;
                    const saved = await tauriBridge.setLogLevel(next);
                    setDiagLevel(saved);
                    await loadDiagnostics();
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white font-mono text-xs"
                >
                  <option value="ERROR">ERROR</option>
                  <option value="WARN">WARN</option>
                  <option value="INFO">INFO</option>
                  <option value="DEBUG">DEBUG</option>
                  <option value="TRACE">TRACE</option>
                </select>

                <select
                  aria-label="Filter logs by severity"
                  value={diagFilter}
                  onChange={(e) => {
                    const f = e.target.value as LogLevel | 'ALL';
                    setDiagFilter(f);
                    loadDiagnostics(f);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs"
                >
                  <option value="ALL">All Severities</option>
                  <option value="ERROR">Errors Only</option>
                  <option value="WARN">Warnings &amp; Errors</option>
                  <option value="INFO">Info &amp; Above</option>
                  <option value="DEBUG">Debug &amp; Above</option>
                  <option value="TRACE">Trace (All)</option>
                </select>

                <input
                  type="text"
                  value={diagSearch}
                  onChange={(e) => setDiagSearch(e.target.value)}
                  placeholder="Filter component or message..."
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs w-48"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${diagBusy ? 'animate-spin' : ''}`} />}
                  onClick={() => loadDiagnostics()}
                >
                  Refresh
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Copy className="w-3.5 h-3.5" />}
                  onClick={async () => {
                    const bundle = await tauriBridge.exportDiagnosticsBundle();
                    if (navigator.clipboard) {
                      await navigator.clipboard.writeText(JSON.stringify(bundle, null, 2));
                      setDiagNotice('Sanitized diagnostics bundle copied to clipboard.');
                      setTimeout(() => setDiagNotice(null), 2500);
                    }
                  }}
                >
                  Copy Bundle
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Download className="w-3.5 h-3.5" />}
                  onClick={async () => {
                    const bundle = await tauriBridge.exportDiagnosticsBundle();
                    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
                      type: 'application/json',
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `beamdrop-diagnostics-${new Date().toISOString().slice(0, 10)}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    setDiagNotice('Sanitized diagnostics exported.');
                    setTimeout(() => setDiagNotice(null), 2500);
                  }}
                >
                  Export JSON
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={async () => {
                    await tauriBridge.clearApplicationLogs();
                    setDiagLogs([]);
                    await loadDiagnostics();
                    setDiagNotice('Application logs cleared.');
                    setTimeout(() => setDiagNotice(null), 2000);
                  }}
                >
                  Clear
                </Button>
              </div>
            </div>

            {diagNotice && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                {diagNotice}
              </p>
            )}

            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-950 text-neutral-200 font-mono text-[11px] max-h-80 overflow-y-auto divide-y divide-neutral-800/70">
              {diagLogs
                .filter((entry) => {
                  if (!diagSearch.trim()) return true;
                  const q = diagSearch.trim().toLowerCase();
                  return (
                    entry.component.toLowerCase().includes(q) ||
                    entry.message.toLowerCase().includes(q) ||
                    (entry.context || '').toLowerCase().includes(q)
                  );
                })
                .map((entry) => {
                  const levelCls =
                    entry.level === 'ERROR'
                      ? 'text-rose-400'
                      : entry.level === 'WARN'
                        ? 'text-amber-400'
                        : entry.level === 'DEBUG' || entry.level === 'TRACE'
                          ? 'text-neutral-400'
                          : 'text-cyan-400';
                  return (
                    <div key={entry.id} className="px-3 py-2 flex items-start gap-2.5">
                      <span className="text-neutral-500 shrink-0 tabular-nums">
                        {new Date(entry.timestamp).toLocaleTimeString()}
                      </span>
                      <span className={`font-semibold w-12 shrink-0 ${levelCls}`}>
                        {entry.level}
                      </span>
                      <span className="text-neutral-400 shrink-0">[{entry.component}]</span>
                      <div className="min-w-0 flex-1 break-words">
                        <span className="text-neutral-100">{entry.message}</span>
                        {entry.context && (
                          <span className="text-neutral-500 ml-2">{entry.context}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              {diagLogs.length === 0 && (
                <div className="px-4 py-8 text-center text-neutral-500">
                  No log entries matching the selected severity filter.
                </div>
              )}
            </div>
          </SettingsSection>
        </div>
      )}

      <ReleaseNotesModal
        isOpen={isReleaseNotesOpen}
        onClose={() => setIsReleaseNotesOpen(false)}
        onDismissVersion={async (ver) => {
          const next = await tauriBridge.dismissReleaseNotes(ver);
          setUpdatePrefs(next);
        }}
      />

      <Modal
        isOpen={licenseModalMode !== 'none'}
        onClose={() => setLicenseModalMode('none')}
        size="lg"
        title={licenseModalMode === 'mit' ? 'BeamDrop MIT License' : 'Third-Party Open-Source Licenses'}
        description={
          licenseModalMode === 'mit'
            ? 'Permissive open-source software license'
            : 'Core Rust, Tauri, cryptography, and React dependencies bundled in BeamDrop'
        }
      >
        {licenseModalMode === 'mit' ? (
          <pre className="p-4 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-xs font-mono whitespace-pre-wrap text-neutral-700 dark:text-neutral-300 max-h-80 overflow-y-auto">
            {MIT_LICENSE_TEXT}
          </pre>
        ) : (
          <div className="max-h-80 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
            {OPEN_SOURCE_DEPENDENCIES.map((dep) => (
              <div key={dep.name} className="py-2 flex items-center justify-between gap-4">
                <div>
                  <span className="font-medium text-neutral-900 dark:text-white">{dep.name}</span>
                  <span className="text-neutral-500 ml-2">{dep.layer}</span>
                </div>
                <div className="font-mono tabular-nums text-neutral-600 dark:text-neutral-300">
                  {dep.version} · {dep.license}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};
