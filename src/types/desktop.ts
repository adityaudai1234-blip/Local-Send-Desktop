export type ThemeMode = 'light' | 'dark' | 'system';

export interface ApplicationPreferences {
  theme: ThemeMode;
  language: string;
  uiScale: number;
  launchOnStartup: boolean;
  launchMinimized: boolean;
  minimizeToTrayOnClose: boolean;
  minimizeToTrayOnMinimize: boolean;
  showTrayIcon: boolean;
  continueTransfersInBackground: boolean;
  sidebarCollapsed: boolean;
}

export interface NotificationSettings {
  enabled: boolean;
  incomingTransfer: boolean;
  transferStarted: boolean;
  transferCompleted: boolean;
  transferFailed: boolean;
  deviceConnection: boolean;
  deviceDiscovery: boolean;
  securityAlerts: boolean;
  soundEnabled: boolean;
}

export type NotificationCategory =
  | 'incoming_transfer'
  | 'transfer_started'
  | 'transfer_completed'
  | 'transfer_failed'
  | 'device_connection'
  | 'device_discovery'
  | 'security_alert'
  | 'info';

export type NotificationLevel = 'info' | 'success' | 'warning' | 'error';

export interface DesktopNotificationEventPayload {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  level: NotificationLevel;
  timestamp: number;
  transferId?: string | null;
  deviceId?: string | null;
  destinationDirectory?: string | null;
}

export interface DesktopNotificationItem extends DesktopNotificationEventPayload {
  read: boolean;
}

export interface OnboardingStatus {
  completed: boolean;
  skipped: boolean;
  currentStep: string;
  completedSteps: string[];
  completedAt?: number | null;
}

export interface AccessibilitySettings {
  reducedMotion: boolean;
  highContrast: boolean;
  keyboardHints: boolean;
  screenReaderAnnouncements: boolean;
}

export interface TrayStatus {
  visible: boolean;
  activeTransfersCount: number;
  pausedTransfersCount: number;
  connectedDevicesCount: number;
  networkActive: boolean;
  isWindowHidden: boolean;
  tooltip: string;
}

export interface ApplicationStatus {
  version: string;
  protocolVersion: string;
  platform: string;
  arch: string;
  windowVisible: boolean;
  minimizedToTray: boolean;
  backgroundTransfersRunning: boolean;
  activeTransfersCount: number;
  networkServiceRunning: boolean;
  discoveryActive: boolean;
  connectedPeersCount: number;
}

export interface SystemIntegrationStatus {
  platform: string;
  nativeDialogsSupported: boolean;
  nativeNotificationsSupported: boolean;
  systemTraySupported: boolean;
  revealInFileManagerSupported: boolean;
  clipboardSupported: boolean;
  trayActive: boolean;
  minimizedToTray: boolean;
}

export interface FilePreviewMetadata {
  fileName: string;
  path: string;
  size: number;
  modifiedAtMs?: number | null;
  extension: string;
  category: 'image' | 'video' | 'audio' | 'document' | 'text' | 'code' | 'archive' | 'other';
  mimeType: string;
  readable: boolean;
  textSnippet?: string | null;
  truncated: boolean;
}

export interface AppErrorDetails {
  id: string;
  title: string;
  message: string;
  suggestion: string;
  code?: string;
  rawDetails?: string;
  retryable: boolean;
  timestamp: number;
}

export type LogLevel = 'ERROR' | 'WARN' | 'INFO' | 'DEBUG' | 'TRACE';

export interface ApplicationLogEntry {
  id: string;
  timestamp: number;
  level: LogLevel;
  component: string;
  message: string;
  context?: string | null;
}

export interface DiagnosticsSummary {
  appVersion: string;
  protocolVersion: string;
  os: string;
  arch: string;
  logLevel: LogLevel;
  logFilePath?: string | null;
  logFileBytes: number;
  bufferedEntries: number;
  activeConnections: number;
  activeTransfers: number;
  trustedDevicesCount: number;
  strictIdentityPinning: boolean;
  discoveryActive: boolean;
  generatedAt: number;
}

export interface DiagnosticsExportBundle {
  summary: DiagnosticsSummary;
  recentLogs: ApplicationLogEntry[];
  exportedAt: number;
  sanitized: boolean;
}
