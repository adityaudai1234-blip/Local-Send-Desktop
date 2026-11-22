import React from 'react';
import {
  Bell,
  ChevronRight,
  Keyboard,
  Menu,
  Minimize2,
  Plus,
  Radio,
  RefreshCw,
} from 'lucide-react';
import { useDeviceStore } from '../../stores/deviceStore';
import { useConnectionStore } from '../../stores/connectionStore';
import { useAppStore } from '../../stores/appStore';

interface HeaderProps {
  title: string;
  subtitle?: string;
  breadcrumbParent?: string;
  onBackToParent?: () => void;
  onOpenMobileMenu?: () => void;
  onOpenManualAdd?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  breadcrumbParent,
  onBackToParent,
  onOpenMobileMenu,
  onOpenManualAdd,
}) => {
  const { localDevice, discoveryState, isSearching, refreshDevices, startDiscovery, stopDiscovery } =
    useDeviceStore();
  const { connections } = useConnectionStore();
  const {
    notifications,
    systemIntegration,
    setNotificationsDrawerOpen,
    setShortcutsHelpOpen,
    minimizeToTray,
  } = useAppStore();

  const unreadCount = notifications.filter((n) => !n.read).length;
  const connectedCount = Object.values(connections).filter((c) => c.state === 'connected').length;

  return (
    <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-neutral-200 dark:border-neutral-800 bg-white/75 dark:bg-neutral-900/60 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 lg:hidden shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            {breadcrumbParent && (
              <>
                <button
                  type="button"
                  onClick={onBackToParent}
                  className="text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white truncate"
                >
                  {breadcrumbParent}
                </button>
                <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              </>
            )}
            <h2 className="text-base sm:text-lg font-semibold text-neutral-900 dark:text-white leading-tight truncate">
              {title}
            </h2>
          </div>
          {subtitle && (
            <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate hidden sm:block">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* Local Device & Network Telemetry */}
        <div className="hidden xl:flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-[11px] text-neutral-600 dark:text-neutral-400 font-mono tabular-nums">
          <span className="truncate max-w-[140px] font-sans font-medium text-neutral-800 dark:text-neutral-200">
            {localDevice?.name || 'BeamDrop'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{connectedCount} linked</span>
        </div>

        {/* Discovery Toggle */}
        <button
          type="button"
          onClick={() => (discoveryState.isActive ? stopDiscovery() : startDiscovery())}
          aria-pressed={discoveryState.isActive}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
            discoveryState.isActive
              ? 'border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-700'
              : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <Radio
            className={`w-3.5 h-3.5 ${
              discoveryState.isActive ? 'text-cyan-500 animate-pulse' : 'text-neutral-400'
            }`}
          />
          <span className="hidden md:inline">
            {discoveryState.isActive ? 'Discovery On' : 'Discovery Off'}
          </span>
        </button>

        {/* Refresh Devices Button */}
        <button
          type="button"
          onClick={() => refreshDevices()}
          disabled={isSearching}
          aria-label="Refresh nearby devices"
          title="Refresh nearby devices"
          className="p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${isSearching ? 'animate-spin text-cyan-500' : ''}`} />
        </button>

        {/* Notification Center Bell */}
        <button
          type="button"
          onClick={() => setNotificationsDrawerOpen(true)}
          aria-label={`Open Notification Center (${unreadCount} unread)`}
          title="Notification Center"
          className="relative p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-cyan-500 text-white text-[10px] font-mono tabular-nums font-bold flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {/* Keyboard Shortcuts Button */}
        <button
          type="button"
          onClick={() => setShortcutsHelpOpen(true)}
          aria-label="Keyboard shortcuts (?)"
          title="Keyboard shortcuts (?)"
          className="hidden sm:inline-flex p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
        >
          <Keyboard className="w-4 h-4" />
        </button>

        {/* Minimize to Tray (when supported on native desktop) */}
        {systemIntegration?.systemTraySupported && (
          <button
            type="button"
            onClick={minimizeToTray}
            aria-label="Minimize to system tray"
            title="Minimize to system tray"
            className="hidden sm:inline-flex p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
        )}

        {/* Manual Add Device Button */}
        {onOpenManualAdd && (
          <button
            type="button"
            onClick={onOpenManualAdd}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Add by IP</span>
          </button>
        )}
      </div>
    </header>
  );
};
