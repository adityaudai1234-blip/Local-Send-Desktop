import { beforeEach, describe, expect, it } from 'vitest';
import { useDeviceStore } from '../../src/stores/deviceStore';
import { useTransferStore } from '../../src/stores/transferStore';
import { useSettingsStore } from '../../src/stores/settingsStore';
import { useAppStore } from '../../src/stores/appStore';
import { tauriBridge } from '../../src/services/tauriBridge';

describe('Zustand Application & Feature Stores', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('initializes deviceStore, validates IPv4 manual peers, and updates device name', async () => {
    await useDeviceStore.getState().init();
    expect(useDeviceStore.getState().localDevice).not.toBeNull();
    expect(useDeviceStore.getState().discoveryState.isActive).toBe(true);

    // Invalid IP rejects cleanly
    const badIp = await useDeviceStore.getState().addManualDevice('not-an-ip-address');
    expect(badIp).toBe(false);
    expect(useDeviceStore.getState().error).toMatch(/valid IPv4 address/i);

    // Blank name rejects cleanly
    const blankOk = await useDeviceStore.getState().updateDeviceName('   ');
    expect(blankOk).toBe(false);

    // Valid name persists
    const renamed = await useDeviceStore.getState().updateDeviceName('Workstation-99');
    expect(renamed).toBe(true);
    expect(useDeviceStore.getState().localDevice?.name).toBe('Workstation-99');
  });

  it('manages selected files, download path, incoming proposals, and transfer lifecycle in transferStore', async () => {
    await useTransferStore.getState().init();

    const sampleFile = new File(['hello beamdrop payload'], 'notes.txt', {
      type: 'text/plain',
    });
    await useTransferStore.getState().addFiles([sampleFile]);
    expect(useTransferStore.getState().selectedFiles.length).toBeGreaterThanOrEqual(1);

    const addedId = useTransferStore.getState().selectedFiles[0].id;
    await useTransferStore.getState().removeSelectedFile(addedId);
    expect(useTransferStore.getState().selectedFiles.some((f) => f.id === addedId)).toBe(false);

    await useTransferStore.getState().setDownloadDirectory('/tmp/beamdrop-custom-downloads');
    expect(useTransferStore.getState().downloadDirectory).toBe('/tmp/beamdrop-custom-downloads');

    // Simulate incoming proposal in preview mode & reject cleanly
    useTransferStore.getState().simulateIncomingProposal();
    const proposal = useTransferStore.getState().activeIncomingProposal;
    expect(proposal).not.toBeNull();
    if (proposal) {
      await useTransferStore.getState().rejectIncomingTransfer(proposal.transferId, 'Declined by test');
      expect(useTransferStore.getState().activeIncomingProposal).toBeNull();
    }
  });

  it('persists settingsStore preferences and toggles themes cleanly', () => {
    useSettingsStore.getState().setTheme('light');
    expect(useSettingsStore.getState().theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    useSettingsStore.getState().toggleTheme();
    expect(useSettingsStore.getState().theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    useSettingsStore.getState().updateSettings({ discoveryPort: 54444, quickSave: true });
    expect(useSettingsStore.getState().discoveryPort).toBe(54444);
    expect(useSettingsStore.getState().quickSave).toBe(true);
  });

  it('handles appStore notifications, read counters, and structured errors', () => {
    useAppStore.getState().clearNotifications();
    useAppStore.getState().pushNotification({
      category: 'transfer_completed',
      title: 'Archive Sent',
      body: 'build.zip verified cleanly',
      level: 'success',
    });

    expect(useAppStore.getState().notifications.length).toBe(1);
    expect(useAppStore.getState().notifications[0].read).toBe(false);

    useAppStore.getState().markAllNotificationsRead();
    expect(useAppStore.getState().notifications[0].read).toBe(true);

    useAppStore.getState().reportError('EACCES: Permission denied creating target directory', 'receiver');
    const err = useAppStore.getState().structuredError;
    expect(err).not.toBeNull();
    expect(err?.title).toBeTruthy();

    useAppStore.getState().clearStructuredError();
    expect(useAppStore.getState().structuredError).toBeNull();
  });

  it('redacts sensitive secrets inside diagnostic logs cleanly', async () => {
    await tauriBridge.clearApplicationLogs();
    await tauriBridge.setLogLevel('DEBUG');
    const logs = await tauriBridge.getApplicationLogs('ALL', 20);
    expect(logs.length).toBeGreaterThanOrEqual(1);
    const bundle = await tauriBridge.exportDiagnosticsBundle();
    expect(bundle.sanitized).toBe(true);
    expect(bundle.summary.logLevel).toBe('DEBUG');
  });

  it('validates HTTPS update endpoints, persists release channels, and exposes synchronized About metadata', async () => {
    const about = await tauriBridge.getAboutMetadata();
    expect(about.appName).toBe('BeamDrop');
    expect(about.identifier).toBe('com.beamdrop.app');
    expect(about.version).toBe('1.0.0');

    await expect(
      tauriBridge.updateUpdateSettings({
        autoCheck: true,
        notifyWhenAvailable: true,
        autoDownload: false,
        channel: 'stable',
        customEndpoint: 'http://insecure.example.com/latest.json',
      })
    ).rejects.toThrow(/HTTPS/i);

    const saved = await tauriBridge.updateUpdateSettings({
      autoCheck: true,
      notifyWhenAvailable: true,
      autoDownload: false,
      channel: 'beta',
      customEndpoint: 'https://releases.beamdrop.app/latest.json',
    });
    expect(saved.channel).toBe('beta');
    expect(saved.customEndpoint).toBe('https://releases.beamdrop.app/latest.json');

    const dismissed = await tauriBridge.dismissReleaseNotes('1.0.0');
    expect(dismissed.dismissedVersion).toBe('1.0.0');
  });
});

