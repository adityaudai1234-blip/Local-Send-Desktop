import React from 'react';
import {
  LayoutDashboard,
  Radio,
  ArrowLeftRight,
  Clock,
  BarChart3,
  Settings,
  Sun,
  Moon,
  Cpu,
  ShieldCheck,
  Wifi,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Monitor,
  X,
} from 'lucide-react';
import { useDeviceStore } from '../../stores/deviceStore';
import { usePairingStore } from '../../stores/pairingStore';
import { useTransferStore } from '../../stores/transferStore';
import { useSecurityStore } from '../../stores/securityStore';
import { useAppStore } from '../../stores/appStore';
import { isTauriEnvironment } from '../../services/tauriBridge';
import { formatShortcutLabel } from '../../utils/desktopHelpers';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  mobileOpen = false,
  onCloseMobile,
}) => {
  const { discoveryState } = useDeviceStore();
  const { trustedDevices } = usePairingStore();
  const { overviewStats } = useTransferStore();
  const { posture } = useSecurityStore();
  const {
    preferences,
    accessibilitySettings,
    appStatus,
    updatePreferences,
    setThemeMode,
  } = useAppStore();

  const isNative = isTauriEnvironment();
  const collapsed = preferences.sidebarCollapsed;
  const showHints = accessibilitySettings.keyboardHints && !collapsed;

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'devices', label: 'Nearby Devices', icon: Radio, count: discoveryState.deviceCount, shortcut: 'Mod+D' },
    { id: 'trusted', label: 'Trusted Devices', icon: ShieldCheck, count: trustedDevices.length },
    { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight, count: overviewStats.activeCount, shortcut: 'Mod+T' },
    { id: 'history', label: 'History', icon: Clock, shortcut: 'Mod+H' },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'security', label: 'Security & Audit', icon: Lock, count: posture?.activeVerifiedSessions },
    { id: 'settings', label: 'Settings', icon: Settings, shortcut: 'Mod+,' },
  ];

  const cycleTheme = () => {
    const order: Array<'dark' | 'light' | 'system'> = ['dark', 'light', 'system'];
    const next = order[(order.indexOf(preferences.theme) + 1) % order.length];
    setThemeMode(next);
  };

  const renderSidebarBody = (forceExpanded = false) => {
    const isMini = collapsed && !forceExpanded;
    return (
      <aside
        aria-label="Primary Sidebar Navigation"
        className={`${
          isMini ? 'w-[68px]' : 'w-60'
        } shrink-0 h-full flex flex-col justify-between border-r border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 select-none transition-[width] duration-200`}
      >
        <div>
          {/* Brand + Collapse Button */}
          <div className="h-16 flex items-center justify-between px-4 border-b border-neutral-200 dark:border-neutral-800 gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-black border border-neutral-200 dark:border-neutral-800 flex items-center justify-center overflow-hidden shadow-xs shrink-0">
                <img
                  src="/assets/aistudio/Icon_Wifi_3b0d4cd9.png"
                  alt="BeamDrop icon"
                  className="w-full h-full object-cover"
                />
              </div>
              {!isMini && (
                <div className="min-w-0">
                  <h1 className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-white leading-none truncate">
                    BeamDrop
                  </h1>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Local Peer Share
                  </span>
                </div>
              )}
            </div>

            {forceExpanded ? (
              <button
                type="button"
                aria-label="Close navigation drawer"
                onClick={onCloseMobile}
                className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:hover:text-white lg:hidden"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                aria-label={isMini ? 'Expand sidebar' : 'Collapse sidebar'}
                title={isMini ? 'Expand sidebar' : 'Collapse sidebar'}
                onClick={() => updatePreferences({ sidebarCollapsed: !collapsed })}
                className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-800 transition-colors shrink-0"
              >
                {isMini ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
              </button>
            )}
          </div>

          {/* Navigation */}
          <nav aria-label="Main Sections" className="p-2.5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  title={isMini ? item.label : undefined}
                  onClick={() => {
                    onSelectTab(item.id);
                    onCloseMobile?.();
                  }}
                  className={`w-full flex items-center ${
                    isMini ? 'justify-center px-2' : 'justify-between px-3'
                  } py-2 rounded-lg text-xs font-medium transition-colors relative ${
                    isActive
                      ? 'bg-neutral-200/80 dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-cyan-600 dark:text-cyan-400' : ''}`} />
                    {!isMini && <span className="truncate">{item.label}</span>}
                  </div>

                  {!isMini && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.count !== undefined && item.count > 0 && (
                        <span className="text-[11px] font-mono tabular-nums font-medium text-neutral-500 dark:text-neutral-400">
                          {item.count}
                        </span>
                      )}
                      {showHints && item.shortcut && (
                        <kbd className="hidden xl:inline-block text-[10px] font-mono text-neutral-400 px-1 py-0.5 rounded bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-700/70">
                          {formatShortcutLabel(item.shortcut)}
                        </kbd>
                      )}
                    </div>
                  )}

                  {isMini && item.count !== undefined && item.count > 0 && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-cyan-500 absolute top-2 right-2"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer System Info */}
        <div className="p-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
          {!isMini && (
            <div className="px-3 py-2.5 rounded-lg bg-neutral-100 dark:bg-neutral-950/60 border border-neutral-200/60 dark:border-neutral-800/80 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5 text-neutral-400" />
                  mDNS Network
                </span>
                <span className="text-[11px] font-mono text-neutral-700 dark:text-neutral-300">
                  {discoveryState.isActive ? 'Active' : 'Paused'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-neutral-500">
                <span className="flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-neutral-400" />
                  Runtime
                </span>
                <span className="font-mono">{isNative ? 'Tauri 2 Rust' : 'Web Bridge'}</span>
              </div>
              {appStatus?.backgroundTransfersRunning && (
                <div className="text-[10px] text-cyan-600 dark:text-cyan-400 font-mono pt-0.5">
                  Background queue active
                </div>
              )}
            </div>
          )}

          <div className={`flex items-center ${isMini ? 'justify-center' : 'justify-between px-1'}`}>
            {!isMini && (
              <div className="text-xs text-neutral-500 dark:text-neutral-400">
                <span>BeamDrop v1.0.0</span>
              </div>
            )}

            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`Cycle theme (current: ${preferences.theme})`}
              title={`Theme: ${preferences.theme} (click to switch)`}
              className="p-1.5 rounded-md text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-800 transition-colors"
            >
              {preferences.theme === 'dark' ? (
                <Moon className="w-4 h-4" />
              ) : preferences.theme === 'light' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Monitor className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </aside>
    );
  };

  return (
    <>
      <div className="hidden lg:block h-full">{renderSidebarBody(false)}</div>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-black/50 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onCloseMobile?.();
          }}
        >
          <div className="h-full">{renderSidebarBody(true)}</div>
        </div>
      )}
    </>
  );
};
