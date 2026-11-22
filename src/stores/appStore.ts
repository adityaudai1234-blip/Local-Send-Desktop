import { create } from 'zustand';
import type {
  AccessibilitySettings,
  AppErrorDetails,
  ApplicationPreferences,
  ApplicationStatus,
  DesktopNotificationEventPayload,
  DesktopNotificationItem,
  NotificationSettings,
  OnboardingStatus,
  SystemIntegrationStatus,
  ThemeMode,
  TrayStatus,
} from '../types/desktop';
import { tauriBridge } from '../services/tauriBridge';
import { mapRawErrorToDetails } from '../utils/desktopHelpers';
import { useSettingsStore } from './settingsStore';

export function resolveEffectiveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'dark';
}

export function applyDocumentVisualPreferences(
  prefs: Pick<ApplicationPreferences, 'theme' | 'uiScale'>,
  a11y: Pick<AccessibilitySettings, 'reducedMotion' | 'highContrast'>
) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const effective = resolveEffectiveTheme(prefs.theme);

  if (effective === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  root.style.setProperty('--ui-scale', String(prefs.uiScale || 1.0));
  root.setAttribute('data-reduced-motion', a11y.reducedMotion ? 'true' : 'false');
  root.setAttribute('data-high-contrast', a11y.highContrast ? 'true' : 'false');
}

interface AppStoreState {
  initialized: boolean;
  preferences: ApplicationPreferences;
  notificationSettings: NotificationSettings;
  onboardingStatus: OnboardingStatus;
  accessibilitySettings: AccessibilitySettings;
  trayStatus: TrayStatus | null;
  appStatus: ApplicationStatus | null;
  systemIntegration: SystemIntegrationStatus | null;
  effectiveTheme: 'light' | 'dark';

  notifications: DesktopNotificationItem[];
  activeToast: DesktopNotificationItem | null;
  structuredError: AppErrorDetails | null;
  lastNotificationAnnouncement: string;

  selectedDeviceDetailsId: string | null;
  isShortcutsHelpOpen: boolean;
  isNotificationsDrawerOpen: boolean;
  isOnboardingOpen: boolean;
  searchFocusCounter: number;

  init: () => Promise<void>;
  updatePreferences: (patch: Partial<ApplicationPreferences>) => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  updateNotificationSettings: (patch: Partial<NotificationSettings>) => Promise<void>;
  updateAccessibilitySettings: (patch: Partial<AccessibilitySettings>) => Promise<void>;

  updateOnboardingStatus: (status: OnboardingStatus) => Promise<void>;
  replayOnboarding: () => Promise<void>;
  closeOnboarding: () => void;

  refreshSystemStatus: () => Promise<void>;
  minimizeToTray: () => Promise<void>;
  restoreFromTray: () => Promise<void>;

  pushNotification: (payload: Omit<DesktopNotificationEventPayload, 'id' | 'timestamp'> & { id?: string; timestamp?: number }) => void;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
  dismissNotification: (id: string) => void;
  clearNotifications: () => void;
  dismissToast: () => void;

  reportError: (rawError: string, source?: string) => void;
  clearStructuredError: () => void;

  setSelectedDeviceDetailsId: (deviceId: string | null) => void;
  setShortcutsHelpOpen: (open: boolean) => void;
  setNotificationsDrawerOpen: (open: boolean) => void;
  triggerSearchFocus: () => void;
}

const DEFAULT_PREFS: ApplicationPreferences = {
  theme: 'dark',
  language: 'en',
  uiScale: 1.0,
  launchOnStartup: false,
  launchMinimized: false,
  minimizeToTrayOnClose: true,
  minimizeToTrayOnMinimize: false,
  showTrayIcon: true,
  continueTransfersInBackground: true,
  sidebarCollapsed: false,
};

const DEFAULT_NOTIF_SETTINGS: NotificationSettings = {
  enabled: true,
  incomingTransfer: true,
  transferStarted: false,
  transferCompleted: true,
  transferFailed: true,
  deviceConnection: true,
  deviceDiscovery: false,
  securityAlerts: true,
  soundEnabled: false,
};

const DEFAULT_ONBOARDING: OnboardingStatus = {
  completed: false,
  skipped: false,
  currentStep: 'welcome',
  completedSteps: [],
  completedAt: null,
};

const DEFAULT_A11Y: AccessibilitySettings = {
  reducedMotion: false,
  highContrast: false,
  keyboardHints: true,
  screenReaderAnnouncements: true,
};

let systemMediaAttached = false;
let bridgeSubscribed = false;

export const useAppStore = create<AppStoreState>((set, get) => ({
  initialized: false,
  preferences: DEFAULT_PREFS,
  notificationSettings: DEFAULT_NOTIF_SETTINGS,
  onboardingStatus: DEFAULT_ONBOARDING,
  accessibilitySettings: DEFAULT_A11Y,
  trayStatus: null,
  appStatus: null,
  systemIntegration: null,
  effectiveTheme: resolveEffectiveTheme('dark'),

  notifications: [],
  activeToast: null,
  structuredError: null,
  lastNotificationAnnouncement: '',

  selectedDeviceDetailsId: null,
  isShortcutsHelpOpen: false,
  isNotificationsDrawerOpen: false,
  isOnboardingOpen: false,
  searchFocusCounter: 0,

  init: async () => {
    try {
      const [prefs, notifSettings, onboarding, a11y, tray, appStat, sysInt] = await Promise.all([
        tauriBridge.getApplicationPreferences(),
        tauriBridge.getNotificationSettings(),
        tauriBridge.getOnboardingStatus(),
        tauriBridge.getAccessibilitySettings(),
        tauriBridge.getTrayStatus(),
        tauriBridge.getApplicationStatus(),
        tauriBridge.getSystemIntegrationStatus(),
      ]);

      const effective = resolveEffectiveTheme(prefs.theme);
      applyDocumentVisualPreferences(prefs, a11y);

      useSettingsStore.getState().updateSettings({
        theme: effective,
        notificationsEnabled: notifSettings.enabled,
        notifyOnDiscovery: notifSettings.deviceDiscovery,
        minimizeToTray: prefs.minimizeToTrayOnClose,
        launchMinimized: prefs.launchMinimized,
      });

      const shouldShowOnboarding = !onboarding.completed && !onboarding.skipped;

      set({
        initialized: true,
        preferences: prefs,
        notificationSettings: notifSettings,
        onboardingStatus: onboarding,
        accessibilitySettings: a11y,
        trayStatus: tray,
        appStatus: appStat,
        systemIntegration: sysInt,
        effectiveTheme: effective,
        isOnboardingOpen: shouldShowOnboarding,
      });

      if (!systemMediaAttached && typeof window !== 'undefined' && window.matchMedia) {
        systemMediaAttached = true;
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const listener = () => {
          const curPrefs = get().preferences;
          if (curPrefs.theme === 'system') {
            const nextEff = resolveEffectiveTheme('system');
            applyDocumentVisualPreferences(curPrefs, get().accessibilitySettings);
            set({ effectiveTheme: nextEff });
            useSettingsStore.getState().updateSettings({ theme: nextEff });
          }
        };
        mq.addEventListener?.('change', listener);
      }

      if (!bridgeSubscribed) {
        bridgeSubscribed = true;

        tauriBridge.subscribeEvent<DesktopNotificationEventPayload>('notification_received', (evt) => {
          get().pushNotification(evt);
        });

        tauriBridge.subscribeEvent<{ trayStatus?: TrayStatus }>('system_status_changed', () => {
          get().refreshSystemStatus();
        });

        tauriBridge.subscribeEvent<{ visible: boolean; minimizedToTray: boolean }>(
          'application_visibility_changed',
          () => {
            get().refreshSystemStatus();
          }
        );
      }
    } catch (err) {
      get().reportError(err instanceof Error ? err.message : String(err), 'Initialization');
    }
  },

  updatePreferences: async (patch) => {
    const merged: ApplicationPreferences = { ...get().preferences, ...patch };
    const saved = await tauriBridge.updateApplicationPreferences(merged);
    const effective = resolveEffectiveTheme(saved.theme);
    applyDocumentVisualPreferences(saved, get().accessibilitySettings);

    useSettingsStore.getState().updateSettings({
      theme: effective,
      minimizeToTray: saved.minimizeToTrayOnClose,
      launchMinimized: saved.launchMinimized,
    });

    set({ preferences: saved, effectiveTheme: effective });
    await get().refreshSystemStatus();
  },

  setThemeMode: async (mode) => {
    await get().updatePreferences({ theme: mode });
  },

  updateNotificationSettings: async (patch) => {
    const merged: NotificationSettings = { ...get().notificationSettings, ...patch };
    const saved = await tauriBridge.updateNotificationSettings(merged);
    await tauriBridge.setNotificationsEnabled(saved.enabled);

    useSettingsStore.getState().updateSettings({
      notificationsEnabled: saved.enabled,
      notifyOnDiscovery: saved.deviceDiscovery,
    });

    set({ notificationSettings: saved });
  },

  updateAccessibilitySettings: async (patch) => {
    const merged: AccessibilitySettings = { ...get().accessibilitySettings, ...patch };
    const saved = await tauriBridge.updateAccessibilitySettings(merged);
    applyDocumentVisualPreferences(get().preferences, saved);
    set({ accessibilitySettings: saved });
  },

  updateOnboardingStatus: async (status) => {
    const saved = await tauriBridge.updateOnboardingStatus(status);
    set({
      onboardingStatus: saved,
      isOnboardingOpen: !saved.completed && !saved.skipped,
    });
  },

  replayOnboarding: async () => {
    const fresh = await tauriBridge.resetOnboarding();
    set({ onboardingStatus: fresh, isOnboardingOpen: true });
  },

  closeOnboarding: () => {
    set({ isOnboardingOpen: false });
  },

  refreshSystemStatus: async () => {
    const [tray, appStat, sysInt] = await Promise.all([
      tauriBridge.getTrayStatus(),
      tauriBridge.getApplicationStatus(),
      tauriBridge.getSystemIntegrationStatus(),
    ]);
    set({ trayStatus: tray, appStatus: appStat, systemIntegration: sysInt });
  },

  minimizeToTray: async () => {
    await tauriBridge.minimizeToTray();
    await get().refreshSystemStatus();
    get().pushNotification({
      category: 'info',
      title: 'BeamDrop Minimized to Tray',
      body: 'BeamDrop continues listening for nearby devices and active transfers while open in the system tray.',
      level: 'info',
    });
  },

  restoreFromTray: async () => {
    await tauriBridge.restoreFromTray();
    await get().refreshSystemStatus();
  },

  pushNotification: (payload) => {
    const settings = get().notificationSettings;
    if (!settings.enabled) return;

    // Prevent duplicates within 2.5s
    const now = Date.now();
    const recentDup = get().notifications.find(
      (n) => n.title === payload.title && n.body === payload.body && now - n.timestamp < 2500
    );
    if (recentDup) return;

    const item: DesktopNotificationItem = {
      id: payload.id || `n-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      category: payload.category,
      title: payload.title,
      body: payload.body,
      level: payload.level,
      timestamp: payload.timestamp ?? now,
      transferId: payload.transferId ?? null,
      deviceId: payload.deviceId ?? null,
      destinationDirectory: payload.destinationDirectory ?? null,
      read: false,
    };

    set((state) => ({
      notifications: [item, ...state.notifications].slice(0, 60),
      activeToast: item,
      lastNotificationAnnouncement: `${item.title}. ${item.body}`,
    }));

    setTimeout(() => {
      if (get().activeToast?.id === item.id) {
        set({ activeToast: null });
      }
    }, 5200);
  },

  markAllNotificationsRead: () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    }));
  },

  markNotificationRead: (id) => {
    set((state) => ({
      notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  },

  dismissNotification: (id) => {
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== id),
      activeToast: state.activeToast?.id === id ? null : state.activeToast,
    }));
  },

  clearNotifications: () => {
    set({ notifications: [], activeToast: null });
  },

  dismissToast: () => {
    set({ activeToast: null });
  },

  reportError: (rawError, source = 'Application') => {
    const details = mapRawErrorToDetails(rawError, source);
    set({ structuredError: details });
  },

  clearStructuredError: () => {
    set({ structuredError: null });
  },

  setSelectedDeviceDetailsId: (deviceId) => {
    set({ selectedDeviceDetailsId: deviceId });
  },

  setShortcutsHelpOpen: (open) => {
    set({ isShortcutsHelpOpen: open });
  },

  setNotificationsDrawerOpen: (open) => {
    set({ isNotificationsDrawerOpen: open });
  },

  triggerSearchFocus: () => {
    set((state) => ({ searchFocusCounter: state.searchFocusCounter + 1 }));
  },
}));
