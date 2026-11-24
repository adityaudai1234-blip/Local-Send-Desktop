import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dashboard } from './pages/Dashboard';
import { Devices } from './pages/Devices';
import { TrustedDevices } from './pages/TrustedDevices';
import { Transfers } from './pages/Transfers';
import { History } from './pages/History';
import { Analytics } from './pages/Analytics';
import { SecurityAudit } from './pages/SecurityAudit';
import { Settings } from './pages/Settings';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { ManualAddModal } from './components/devices/ManualAddModal';
import { DeviceDetailsView } from './components/devices/DeviceDetailsView';
import { TargetDeviceSendModal } from './components/devices/TargetDeviceSendModal';
import { PairingModal } from './components/pairing/PairingModal';
import { QrScannerModal } from './components/pairing/QrScannerModal';
import { PairingRequestModal } from './components/pairing/PairingRequestModal';
import { NotificationCenterDrawer } from './components/common/NotificationCenterDrawer';
import { KeyboardShortcutsModal } from './components/common/KeyboardShortcutsModal';
import { OnboardingModal } from './components/onboarding/OnboardingModal';
import { Modal } from './components/common/Modal';
import { Button, ErrorState, Toast } from './components/ui';
import { useDeviceStore } from './stores/deviceStore';
import { usePairingStore } from './stores/pairingStore';
import { useConnectionStore } from './stores/connectionStore';
import { useTransferStore } from './stores/transferStore';
import { useSecurityStore } from './stores/securityStore';
import { usePerformanceStore } from './stores/performanceStore';
import { useAppStore } from './stores/appStore';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { mapRawErrorToDetails } from './utils/desktopHelpers';
import { extractDroppedItems } from './utils/dropScanner';
import { tauriBridge } from './services/tauriBridge';
import type { DiscoveredDevice } from './types/device';
import { Minimize2, Power, UploadCloud } from 'lucide-react';

export default function App() {
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isManualAddOpen, setIsManualAddOpen] = useState(false);
  const [isPairModalOpen, setIsPairModalOpen] = useState(false);
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [isQuitConfirmOpen, setIsQuitConfirmOpen] = useState(false);
  const [isGlobalDragOver, setIsGlobalDragOver] = useState(false);
  const [globalTargetDevice, setGlobalTargetDevice] = useState<DiscoveredDevice | null>(null);

  const globalFileInputRef = useRef<HTMLInputElement>(null);
  const globalFolderInputRef = useRef<HTMLInputElement>(null);

  const {
    init: initDevice,
    refreshDevices,
    error: deviceError,
    clearError: clearDeviceError,
  } = useDeviceStore();
  const {
    init: initPairing,
    notification: pairingNotification,
    clearNotification: clearPairingNotification,
    error: pairingError,
    clearError: clearPairingError,
  } = usePairingStore();
  const {
    init: initConnection,
    error: connectionError,
    clearError: clearConnectionError,
  } = useConnectionStore();
  const {
    init: initTransfer,
    transfers,
    addFiles,
    addScannedFolder,
    addFolderFromFileList,
    pauseAllTransfers,
    resumeAllTransfers,
    notification: transferNotification,
    clearNotification: clearTransferNotification,
    error: transferError,
    clearError: clearTransferError,
  } = useTransferStore();
  const {
    init: initSecurity,
    error: securityError,
    clearError: clearSecurityError,
  } = useSecurityStore();
  const { init: initPerformance } = usePerformanceStore();

  const {
    init: initApp,
    effectiveTheme,
    activeToast,
    dismissToast,
    structuredError,
    clearStructuredError,
    pushNotification,
    lastNotificationAnnouncement,
    accessibilitySettings,
    selectedDeviceDetailsId,
    setSelectedDeviceDetailsId,
    isShortcutsHelpOpen,
    setShortcutsHelpOpen,
    isNotificationsDrawerOpen,
    setNotificationsDrawerOpen,
    isOnboardingOpen,
    closeOnboarding,
    triggerSearchFocus,
    minimizeToTray,
  } = useAppStore();

  // Initialize all stores & native tray/navigation listeners
  useEffect(() => {
    initApp();
    initDevice();
    initPairing();
    initConnection();
    initTransfer();
    initSecurity();
    initPerformance();

    let unlistenNav: (() => void) | undefined;
    let unlistenTray: (() => void) | undefined;

    tauriBridge
      .subscribeEvent<string>('navigate-tab', (tab) => {
        if (tab) {
          setSelectedDeviceDetailsId(null);
          setCurrentTab(tab);
        }
      })
      .then((fn) => {
        unlistenNav = fn;
      });

    tauriBridge
      .subscribeEvent<{ action?: string }>('tray_action', (payload) => {
        const action = payload?.action;
        if (!action) return;
        if (action === 'send_files') {
          globalFileInputRef.current?.click();
        } else if (action === 'send_folder') {
          globalFolderInputRef.current?.click();
        } else if (action === 'pause_all') {
          pauseAllTransfers();
        } else if (action === 'resume_all') {
          resumeAllTransfers();
        } else if (action === 'preferences' || action === 'show_about') {
          setSelectedDeviceDetailsId(null);
          setCurrentTab('settings');
          if (action === 'show_about' && typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('beamdrop:open-settings-category', { detail: 'about' }));
          }
        }
      })
      .then((fn) => {
        unlistenTray = fn;
      });

    return () => {
      if (unlistenNav) unlistenNav();
      if (unlistenTray) unlistenTray();
    };
  }, [
    initApp,
    initDevice,
    initPairing,
    initConnection,
    initTransfer,
    initSecurity,
    initPerformance,
    pauseAllTransfers,
    resumeAllTransfers,
    setSelectedDeviceDetailsId,
  ]);

  // Forward pairing / transfer notifications into unified App notification inbox + toast
  useEffect(() => {
    if (pairingNotification) {
      pushNotification({
        id: pairingNotification.id,
        category: 'device_connection',
        title: pairingNotification.title,
        body: pairingNotification.message,
        level: pairingNotification.type,
      });
      clearPairingNotification();
    }
  }, [pairingNotification, pushNotification, clearPairingNotification]);

  useEffect(() => {
    if (transferNotification) {
      clearTransferNotification();
    }
  }, [transferNotification, clearTransferNotification]);

  // Global keyboard shortcuts
  const shortcutHandlers = useMemo(
    () => ({
      onSelectFiles: () => globalFileInputRef.current?.click(),
      onSelectFolder: () => globalFolderInputRef.current?.click(),
      onNavigateTab: (tab: string) => {
        setSelectedDeviceDetailsId(null);
        setCurrentTab(tab);
      },
      onFocusSearch: () => triggerSearchFocus(),
      onCloseTopOverlay: () => {
        if (isQuitConfirmOpen) {
          setIsQuitConfirmOpen(false);
          return;
        }
        if (isShortcutsHelpOpen) {
          setShortcutsHelpOpen(false);
          return;
        }
        if (isNotificationsDrawerOpen) {
          setNotificationsDrawerOpen(false);
          return;
        }
        if (isOnboardingOpen) {
          closeOnboarding();
          return;
        }
        if (globalTargetDevice) {
          setGlobalTargetDevice(null);
          return;
        }
        if (isManualAddOpen) {
          setIsManualAddOpen(false);
          return;
        }
        if (isPairModalOpen) {
          setIsPairModalOpen(false);
          return;
        }
        if (isScanModalOpen) {
          setIsScanModalOpen(false);
          return;
        }
        if (selectedDeviceDetailsId) {
          setSelectedDeviceDetailsId(null);
        }
      },
      onRequestQuitOrMinimize: () => setIsQuitConfirmOpen(true),
      onToggleHelp: () => setShortcutsHelpOpen(!isShortcutsHelpOpen),
    }),
    [
      isQuitConfirmOpen,
      isShortcutsHelpOpen,
      isNotificationsDrawerOpen,
      isOnboardingOpen,
      globalTargetDevice,
      isManualAddOpen,
      isPairModalOpen,
      isScanModalOpen,
      selectedDeviceDetailsId,
      setSelectedDeviceDetailsId,
      setShortcutsHelpOpen,
      setNotificationsDrawerOpen,
      closeOnboarding,
      triggerSearchFocus,
    ]
  );

  useKeyboardShortcuts(shortcutHandlers);

  const navigateTab = (tab: string) => {
    setSelectedDeviceDetailsId(null);
    setCurrentTab(tab);
    setMobileMenuOpen(false);
  };

  // Global external drag-and-drop fallback
  const handleWindowDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.dataTransfer?.types?.includes('Files')) {
      e.preventDefault();
      if (!isGlobalDragOver) setIsGlobalDragOver(true);
    }
  };

  const handleWindowDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.currentTarget === e.target || e.clientX <= 0 || e.clientY <= 0) {
      setIsGlobalDragOver(false);
    }
  };

  const handleWindowDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    setIsGlobalDragOver(false);
    const extracted = await extractDroppedItems(e.dataTransfer);
    if (extracted.files.length > 0) {
      await addFiles(extracted.files);
    }
    for (const folder of extracted.folders) {
      await addScannedFolder(folder);
    }
    if (extracted.files.length > 0 || extracted.folders.length > 0) {
      setSelectedDeviceDetailsId(null);
      setCurrentTab('dashboard');
    }
  };

  const getPageTitle = () => {
    if (selectedDeviceDetailsId) {
      return {
        title: 'Device Details',
        subtitle: 'Inspect identity key pinning, network metrics, and file transfer actions',
      };
    }
    switch (currentTab) {
      case 'dashboard':
        return { title: 'Dashboard', subtitle: 'Local network peer overview' };
      case 'devices':
        return { title: 'Nearby Devices', subtitle: 'Discover compatible clients over mDNS' };
      case 'trusted':
        return {
          title: 'Trusted Devices',
          subtitle: 'Manage pinned Ed25519 keys and device revocation',
        };
      case 'transfers':
        return {
          title: 'Active Transfers',
          subtitle: 'Priority queue, background sharing, and recovery',
        };
      case 'history':
        return {
          title: 'Transfer History',
          subtitle: 'Persistent SQLite logs, search, filtering, and export',
        };
      case 'analytics':
        return {
          title: 'Analytics & Insights',
          subtitle: 'Local transfer volume, speeds, and top peers',
        };
      case 'security':
        return {
          title: 'Security & Audit',
          subtitle: 'End-to-end encryption, key rotation, self-tests, and audit log',
        };
      case 'settings':
        return {
          title: 'Settings',
          subtitle: 'Privacy controls, identity, notifications, tray, and accessibility',
        };
      default:
        return { title: 'BeamDrop', subtitle: 'Local file sharing' };
    }
  };

  const { title, subtitle } = getPageTitle();

  const rawError = deviceError || pairingError || connectionError || transferError || securityError;
  const activeErrorDetails = useMemo(() => {
    if (structuredError) return structuredError;
    if (!rawError) return null;
    const source = deviceError
      ? 'Discovery'
      : pairingError
        ? 'Pairing'
        : connectionError
          ? 'Connection'
          : transferError
            ? 'Transfer'
            : 'Security';
    return mapRawErrorToDetails(rawError, source);
  }, [structuredError, rawError, deviceError, pairingError, connectionError, transferError]);

  const activeTransfersCount = transfers.filter((t) =>
    ['transferring', 'queued', 'preparing', 'waiting_for_approval'].includes(t.status)
  ).length;

  return (
    <div
      onDragOver={handleWindowDragOver}
      onDragLeave={handleWindowDragLeave}
      onDrop={handleWindowDrop}
      className={`min-h-screen flex h-screen overflow-hidden bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 font-sans relative ${
        effectiveTheme === 'dark' ? 'dark' : ''
      }`}
    >
      {/* Accessibility Live Region */}
      {accessibilitySettings.screenReaderAnnouncements && (
        <div role="status" aria-live="polite" className="sr-only">
          {lastNotificationAnnouncement}
        </div>
      )}

      {/* Hidden Global Inputs for Mod+O / Mod+Shift+O / Tray Quick Actions */}
      <input
        ref={globalFileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={async (e) => {
          if (e.target.files?.length) {
            await addFiles(e.target.files);
            e.target.value = '';
            navigateTab('dashboard');
          }
        }}
      />
      <input
        ref={globalFolderInputRef}
        type="file"
        multiple
        className="hidden"
        {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        onChange={async (e) => {
          if (e.target.files?.length) {
            await addFolderFromFileList(e.target.files);
            e.target.value = '';
            navigateTab('dashboard');
          }
        }}
      />

      {/* Sidebar Navigation */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={navigateTab}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative">
        <Header
          title={title}
          subtitle={subtitle}
          breadcrumbParent={selectedDeviceDetailsId ? 'Nearby Devices' : undefined}
          onBackToParent={
            selectedDeviceDetailsId ? () => setSelectedDeviceDetailsId(null) : undefined
          }
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenManualAdd={() => setIsManualAddOpen(true)}
        />

        {/* Global Structured Error Banner */}
        {activeErrorDetails && (
          <div className="mx-6 lg:mx-8 mt-4">
            <ErrorState
              error={activeErrorDetails}
              onRetry={() => {
                clearDeviceError();
                clearPairingError();
                clearConnectionError();
                clearTransferError();
                clearSecurityError();
                clearStructuredError();
                refreshDevices();
              }}
              onDismiss={() => {
                clearDeviceError();
                clearPairingError();
                clearConnectionError();
                clearTransferError();
                clearSecurityError();
                clearStructuredError();
              }}
            />
          </div>
        )}

        {/* Scrollable Viewport */}
        <main className="flex-1 overflow-y-auto">
          {selectedDeviceDetailsId ? (
            <DeviceDetailsView
              deviceId={selectedDeviceDetailsId}
              onBack={() => setSelectedDeviceDetailsId(null)}
              onSendFiles={(device) => setGlobalTargetDevice(device)}
            />
          ) : (
            <>
              {currentTab === 'dashboard' && (
                <Dashboard
                  onNavigateToTransfers={() => navigateTab('transfers')}
                  onNavigateToTrusted={() => navigateTab('trusted')}
                  onNavigateToHistory={() => navigateTab('history')}
                />
              )}
              {currentTab === 'devices' && (
                <Devices onNavigateToTransfers={() => navigateTab('transfers')} />
              )}
              {currentTab === 'trusted' && (
                <TrustedDevices
                  onOpenPairModal={() => setIsPairModalOpen(true)}
                  onOpenScanModal={() => setIsScanModalOpen(true)}
                />
              )}
              {currentTab === 'transfers' && <Transfers />}
              {currentTab === 'history' && <History />}
              {currentTab === 'analytics' && <Analytics />}
              {currentTab === 'security' && <SecurityAudit />}
              {currentTab === 'settings' && <Settings />}
            </>
          )}
        </main>
      </div>

      {/* Global Drag-Over Drop Overlay */}
      {isGlobalDragOver && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleWindowDrop}
          className="fixed inset-0 z-40 bg-cyan-500/15 backdrop-blur-xs border-4 border-dashed border-cyan-500 flex items-center justify-center pointer-events-auto"
        >
          <div className="p-8 rounded-2xl bg-white/95 dark:bg-neutral-900/95 border border-cyan-500/40 shadow-2xl text-center space-y-2 max-w-sm">
            <UploadCloud className="w-10 h-10 text-cyan-500 mx-auto" />
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
              Drop Files or Folders to Stage Transfer
            </h3>
            <p className="text-xs text-neutral-500">
              Release anywhere to add items to the BeamDrop queue and select a recipient device.
            </p>
          </div>
        </div>
      )}

      {/* Single Coordinated Floating Toast */}
      {activeToast && (
        <Toast
          notification={activeToast}
          onDismiss={dismissToast}
          onOpenInbox={() => {
            dismissToast();
            setNotificationsDrawerOpen(true);
          }}
        />
      )}

      {/* Global Slide-over & Overlay Modals */}
      <NotificationCenterDrawer onNavigateTab={navigateTab} />

      <KeyboardShortcutsModal
        isOpen={isShortcutsHelpOpen}
        onClose={() => setShortcutsHelpOpen(false)}
      />

      <OnboardingModal
        onNavigateTab={navigateTab}
        onOpenPairModal={() => {
          navigateTab('trusted');
          setIsPairModalOpen(true);
        }}
      />

      <TargetDeviceSendModal
        device={globalTargetDevice}
        onClose={() => setGlobalTargetDevice(null)}
        onTransferStarted={() => navigateTab('transfers')}
      />

      <ManualAddModal isOpen={isManualAddOpen} onClose={() => setIsManualAddOpen(false)} />

      <PairingModal isOpen={isPairModalOpen} onClose={() => setIsPairModalOpen(false)} />

      <QrScannerModal isOpen={isScanModalOpen} onClose={() => setIsScanModalOpen(false)} />

      <PairingRequestModal />

      {/* Safe Quit / Minimize to Tray Dialog (Mod+Q) */}
      <Modal
        isOpen={isQuitConfirmOpen}
        onClose={() => setIsQuitConfirmOpen(false)}
        size="sm"
        title={
          activeTransfersCount > 0 ? 'Transfers Still Running' : 'Minimize or Close BeamDrop'
        }
        description={
          activeTransfersCount > 0
            ? `${activeTransfersCount} transfer(s) are currently active. Minimizing keeps BeamDrop running in the tray until completed.`
            : 'Choose whether to keep BeamDrop listening in the system tray or remain on screen.'
        }
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 text-neutral-600 dark:text-neutral-300">
            Background transfers and mDNS peer discovery continue only while the BeamDrop process
            stays open in the system tray.
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setIsQuitConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="outline"
              leftIcon={<Minimize2 className="w-3.5 h-3.5" />}
              onClick={async () => {
                setIsQuitConfirmOpen(false);
                await minimizeToTray();
              }}
            >
              Minimize to Tray
            </Button>
            <Button
              variant="danger"
              leftIcon={<Power className="w-3.5 h-3.5" />}
              onClick={async () => {
                setIsQuitConfirmOpen(false);
                await tauriBridge.hideMainWindow();
              }}
            >
              Hide Window
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
