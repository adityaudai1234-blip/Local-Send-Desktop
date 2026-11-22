import test from 'node:test';
import assert from 'node:assert/strict';
import {
  exportHistoryToCsv,
  filterAndSortDevices,
  filterHistorySessionsExtra,
  formatShortcutLabel,
  inferSessionFileType,
  mapRawErrorToDetails,
} from '../src/utils/desktopHelpers.ts';
import type { DiscoveredDevice } from '../src/types/device.ts';
import type { TransferSession } from '../src/types/transfer.ts';

test('mapRawErrorToDetails categorizes availability, network, storage, permissions, and security errors', () => {
  const unavailable = mapRawErrorToDetails('Peer device offline / connection refused', 'Connection');
  assert.equal(unavailable.code, 'ERR_DEVICE_UNAVAILABLE');
  assert.equal(unavailable.retryable, true);

  const network = mapRawErrorToDetails('Socket timeout after 30s on port 53317', 'Transfer');
  assert.equal(network.code, 'ERR_NETWORK_FAILURE');
  assert.equal(network.retryable, true);

  const diskFull = mapRawErrorToDetails('ENOSPC: no space left on device', 'Transfer');
  assert.equal(diskFull.code, 'ERR_DISK_FULL');
  assert.equal(diskFull.retryable, false);

  const permission = mapRawErrorToDetails('EACCES: permission denied opening target', 'Filesystem');
  assert.equal(permission.code, 'ERR_PERMISSION_DENIED');
  assert.equal(permission.retryable, false);

  const security = mapRawErrorToDetails('Ed25519 signature pinning mismatch', 'Security');
  assert.equal(security.code, 'ERR_SECURITY_VERIFICATION');
});

test('filterAndSortDevices filters by search, platform, connection, and trust, and sorts deterministically', () => {
  const devices: DiscoveredDevice[] = [
    {
      id: 'dev-a',
      name: 'Alpha Desktop',
      deviceModel: 'Mac Studio',
      platform: 'macos',
      deviceType: 'desktop',
      version: '1.0.0',
      protocolVersion: '1.0',
      ipAddress: '192.168.1.10',
      port: 53317,
      status: 'online',
      lastSeen: 1000,
    },
    {
      id: 'dev-b',
      name: 'Pixel 9 Pro',
      deviceModel: 'Pixel',
      platform: 'android',
      deviceType: 'mobile',
      version: '1.0.0',
      protocolVersion: '1.0',
      ipAddress: '192.168.1.25',
      port: 53317,
      status: 'online',
      lastSeen: 3000,
    },
    {
      id: 'dev-c',
      name: 'Linux Build Box',
      deviceModel: 'Workstation',
      platform: 'linux',
      deviceType: 'desktop',
      version: '1.0.0',
      protocolVersion: '1.0',
      ipAddress: '192.168.1.40',
      port: 53317,
      status: 'online',
      lastSeen: 2000,
    },
  ];

  const connected = new Set(['dev-c']);
  const trusted = new Set(['dev-b', 'dev-c']);

  const connectedOnly = filterAndSortDevices({
    devices,
    searchQuery: '',
    platformFilter: 'all',
    connectionFilter: 'connected',
    trustFilter: 'all',
    sortBy: 'status',
    connectedIds: connected,
    trustedIds: trusted,
  });
  assert.equal(connectedOnly.length, 1);
  assert.equal(connectedOnly[0].id, 'dev-c');

  const statusSorted = filterAndSortDevices({
    devices,
    searchQuery: '',
    platformFilter: 'all',
    connectionFilter: 'all',
    trustFilter: 'all',
    sortBy: 'status',
    connectedIds: connected,
    trustedIds: trusted,
  });
  assert.deepEqual(
    statusSorted.map((d) => d.id),
    ['dev-c', 'dev-b', 'dev-a']
  );

  const searchAndroid = filterAndSortDevices({
    devices,
    searchQuery: '192.168.1.25',
    platformFilter: 'android',
    connectionFilter: 'disconnected',
    trustFilter: 'trusted',
    sortBy: 'name',
    connectedIds: connected,
    trustedIds: trusted,
  });
  assert.equal(searchAndroid.length, 1);
  assert.equal(searchAndroid[0].name, 'Pixel 9 Pro');
});

test('history filters, file type inference, and CSV export produce accurate output', () => {
  const now = 1_750_000_000_000;
  const sessions: TransferSession[] = [
    {
      transferId: 'tr-1',
      direction: 'outgoing',
      senderDeviceId: 'local',
      senderDeviceName: 'This Mac',
      senderPlatform: 'macos',
      recipientDeviceId: 'dev-b',
      recipientDeviceName: 'Pixel 9',
      recipientIp: '192.168.1.25',
      recipientPort: 53317,
      files: [
        {
          fileId: 'f1',
          name: 'vacation.png',
          relativePath: 'vacation.png',
          size: 4096,
          mimeType: 'image/png',
          status: 'completed',
          bytesTransferred: 4096,
          isVerified: true,
        },
      ],
      totalBytes: 4096,
      bytesTransferred: 4096,
      status: 'completed',
      priority: 'normal',
      speedBytesPerSec: 2048,
      startedAt: now - 5_000,
      completedAt: now - 3_000,
      isFolder: false,
    },
    {
      transferId: 'tr-2',
      direction: 'incoming',
      senderDeviceId: 'dev-c',
      senderDeviceName: 'Linux Box',
      senderPlatform: 'linux',
      recipientDeviceId: 'local',
      recipientDeviceName: 'This Mac',
      recipientIp: '192.168.1.40',
      recipientPort: 53317,
      files: [],
      totalBytes: 100_000,
      bytesTransferred: 100_000,
      status: 'completed',
      priority: 'high',
      speedBytesPerSec: 50_000,
      startedAt: now - 12 * 24 * 3600 * 1000,
      completedAt: now - 12 * 24 * 3600 * 1000 + 2_000,
      isFolder: true,
      rootFolderName: 'Projects',
    },
  ];

  assert.equal(inferSessionFileType(sessions[0]), 'image');
  assert.equal(inferSessionFileType(sessions[1]), 'folder');

  const todayImages = filterHistorySessionsExtra(sessions, {
    dateRange: 'today',
    deviceFilter: 'all',
    fileType: 'image',
    nowMs: now,
  });
  assert.equal(todayImages.length, 1);
  assert.equal(todayImages[0].transferId, 'tr-1');

  const csv = exportHistoryToCsv(sessions);
  const lines = csv.trim().split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].includes('durationSeconds,avgSpeedBytesPerSec'));
  assert.ok(lines[1].includes('vacation.png'));
  assert.ok(lines[2].includes('Projects'));
});

test('formatShortcutLabel renders platform-native modifier glyphs cleanly', () => {
  assert.equal(formatShortcutLabel('Mod+Shift+O', true), '⌘⇧O');
  assert.equal(formatShortcutLabel('Mod+Shift+O', false), 'Ctrl+Shift+O');
  assert.equal(formatShortcutLabel('Mod+F', false), 'Ctrl+F');
});
