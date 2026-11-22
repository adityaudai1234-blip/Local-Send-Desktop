import type { DiscoveredDevice } from '../types/device';
import type { TransferSession } from '../types/transfer';
import type { AppErrorDetails } from '../types/desktop';

export function mapRawErrorToDetails(rawError: string, source = 'Application'): AppErrorDetails {
  const lower = rawError.toLowerCase();
  const id = `err-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  if (lower.includes('unavailable') || lower.includes('offline') || lower.includes('connection refused')) {
    return {
      id,
      title: 'Device Unavailable',
      message: 'The target device is not reachable on the local network.',
      suggestion: 'Verify the recipient has BeamDrop open and both devices are on the same Wi-Fi subnet.',
      code: 'ERR_DEVICE_UNAVAILABLE',
      rawDetails: `${source}: ${rawError}`,
      retryable: true,
      timestamp: Date.now(),
    };
  }

  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('network') || lower.includes('socket') || lower.includes('disconnected')) {
    return {
      id,
      title: 'Local Network Interrupted',
      message: 'The peer-to-peer socket connection was interrupted before completion.',
      suggestion: 'Check Wi-Fi signal stability or firewall rules on port 53317, then retry the transfer.',
      code: 'ERR_NETWORK_FAILURE',
      rawDetails: `${source}: ${rawError}`,
      retryable: true,
      timestamp: Date.now(),
    };
  }

  if (lower.includes('no space') || lower.includes('disk full') || lower.includes('enospc') || lower.includes('storage')) {
    return {
      id,
      title: 'Insufficient Disk Space',
      message: 'There is not enough free storage in the destination directory.',
      suggestion: 'Free disk space or change your save folder in Settings -> Transfers.',
      code: 'ERR_DISK_FULL',
      rawDetails: `${source}: ${rawError}`,
      retryable: false,
      timestamp: Date.now(),
    };
  }

  if (lower.includes('permission') || lower.includes('access denied') || lower.includes('eacces') || lower.includes('eperm')) {
    return {
      id,
      title: 'Filesystem Permission Denied',
      message: 'BeamDrop does not have permission to read or write the selected path.',
      suggestion: 'Choose an accessible folder inside your home or Downloads directory.',
      code: 'ERR_PERMISSION_DENIED',
      rawDetails: `${source}: ${rawError}`,
      retryable: false,
      timestamp: Date.now(),
    };
  }

  if (lower.includes('already exists') || lower.includes('conflict') || lower.includes('eexist')) {
    return {
      id,
      title: 'File Already Exists',
      message: 'A file with the same name already exists at the destination.',
      suggestion: 'Rename the file or move existing files out of the destination folder.',
      code: 'ERR_FILE_CONFLICT',
      rawDetails: `${source}: ${rawError}`,
      retryable: false,
      timestamp: Date.now(),
    };
  }

  if (lower.includes('pair') || lower.includes('qr') || lower.includes('pinning') || lower.includes('signature') || lower.includes('decrypt') || lower.includes('aead') || lower.includes('key')) {
    return {
      id,
      title: 'Security or Pairing Verification Failed',
      message: 'Cryptographic identity verification or session key agreement did not succeed.',
      suggestion: 'Generate a fresh QR pairing session or verify device fingerprints in Trusted Devices.',
      code: 'ERR_SECURITY_VERIFICATION',
      rawDetails: `${source}: ${rawError}`,
      retryable: true,
      timestamp: Date.now(),
    };
  }

  return {
    id,
    title: `${source} Action Failed`,
    message: rawError || 'An unexpected error occurred while processing your request.',
    suggestion: 'Review diagnostics below and retry the operation.',
    code: 'ERR_OPERATION_FAILED',
    rawDetails: `${source}: ${rawError}`,
    retryable: true,
    timestamp: Date.now(),
  };
}

export type DeviceSortMode = 'name' | 'recent' | 'status';
export type DeviceConnectionFilter = 'all' | 'connected' | 'disconnected';
export type DeviceTrustFilter = 'all' | 'trusted' | 'untrusted';

export interface DeviceFilterParams {
  devices: DiscoveredDevice[];
  searchQuery: string;
  platformFilter: string;
  connectionFilter: DeviceConnectionFilter;
  trustFilter: DeviceTrustFilter;
  sortBy: DeviceSortMode;
  connectedIds: Set<string>;
  trustedIds: Set<string>;
}

export function filterAndSortDevices(params: DeviceFilterParams): DiscoveredDevice[] {
  const q = params.searchQuery.trim().toLowerCase();

  const filtered = params.devices.filter((dev) => {
    const matchesQuery =
      q === '' ||
      dev.name.toLowerCase().includes(q) ||
      dev.ipAddress.toLowerCase().includes(q) ||
      dev.deviceModel.toLowerCase().includes(q) ||
      dev.id.toLowerCase().includes(q);

    const matchesPlatform =
      params.platformFilter === 'all' || dev.platform === params.platformFilter;

    const isConnected = params.connectedIds.has(dev.id);
    const matchesConnection =
      params.connectionFilter === 'all' ||
      (params.connectionFilter === 'connected' ? isConnected : !isConnected);

    const isTrusted = params.trustedIds.has(dev.id);
    const matchesTrust =
      params.trustFilter === 'all' ||
      (params.trustFilter === 'trusted' ? isTrusted : !isTrusted);

    return matchesQuery && matchesPlatform && matchesConnection && matchesTrust;
  });

  return [...filtered].sort((a, b) => {
    if (params.sortBy === 'name') {
      return a.name.localeCompare(b.name);
    }
    if (params.sortBy === 'recent') {
      return b.lastSeen - a.lastSeen;
    }
    // status: connected first, then trusted, then most recently seen
    const aScore = (params.connectedIds.has(a.id) ? 2 : 0) + (params.trustedIds.has(a.id) ? 1 : 0);
    const bScore = (params.connectedIds.has(b.id) ? 2 : 0) + (params.trustedIds.has(b.id) ? 1 : 0);
    if (aScore !== bScore) return bScore - aScore;
    return b.lastSeen - a.lastSeen;
  });
}

export type HistoryDateRange = 'all' | 'today' | '7d' | '30d';
export type HistoryFileTypeFilter = 'all' | 'folder' | 'image' | 'video' | 'audio' | 'document' | 'archive' | 'other';

export function inferSessionFileType(session: TransferSession): HistoryFileTypeFilter {
  if (session.isFolder) return 'folder';
  const mime = (session.files[0]?.mimeType || '').toLowerCase();
  const name = (session.files[0]?.name || '').toLowerCase();

  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/.test(name)) return 'image';
  if (mime.startsWith('video/') || /\.(mp4|mov|mkv|webm|avi)$/.test(name)) return 'video';
  if (mime.startsWith('audio/') || /\.(mp3|wav|flac|ogg|m4a)$/.test(name)) return 'audio';
  if (mime.includes('pdf') || mime.includes('word') || /\.(pdf|docx?|txt|md|csv|json)$/.test(name)) return 'document';
  if (mime.includes('zip') || mime.includes('tar') || mime.includes('gzip') || /\.(zip|tar|gz|7z|rar)$/.test(name)) return 'archive';
  return 'other';
}

export function filterHistorySessionsExtra(
  sessions: TransferSession[],
  options: {
    dateRange: HistoryDateRange;
    deviceFilter: string;
    fileType: HistoryFileTypeFilter;
    nowMs?: number;
  }
): TransferSession[] {
  const now = options.nowMs ?? Date.now();
  const cutoff =
    options.dateRange === 'today'
      ? now - 24 * 3600 * 1000
      : options.dateRange === '7d'
        ? now - 7 * 24 * 3600 * 1000
        : options.dateRange === '30d'
          ? now - 30 * 24 * 3600 * 1000
          : 0;

  return sessions.filter((s) => {
    if (cutoff > 0 && s.startedAt < cutoff) return false;
    if (options.deviceFilter !== 'all') {
      const peerId = s.direction === 'outgoing' ? s.recipientDeviceId : s.senderDeviceId;
      if (peerId !== options.deviceFilter) return false;
    }
    if (options.fileType !== 'all' && inferSessionFileType(s) !== options.fileType) {
      return false;
    }
    return true;
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportHistoryToCsv(sessions: TransferSession[]): string {
  const headers = [
    'transferId',
    'title',
    'direction',
    'peerDeviceName',
    'peerIp',
    'status',
    'totalBytes',
    'bytesTransferred',
    'fileCount',
    'durationSeconds',
    'avgSpeedBytesPerSec',
    'startedAtIso',
  ];
  const rows = sessions.map((s) => {
    const title = s.rootFolderName || s.files[0]?.name || 'Transfer';
    const peerName = s.direction === 'outgoing' ? s.recipientDeviceName : s.senderDeviceName;
    const durationMs = s.completedAt ? Math.max(100, s.completedAt - s.startedAt) : 0;
    const durationSec = durationMs > 0 ? (durationMs / 1000).toFixed(2) : '0';
    const avgBps =
      durationMs > 0 && s.bytesTransferred > 0
        ? Math.round((s.bytesTransferred / durationMs) * 1000)
        : s.speedBytesPerSec;
    return [
      s.transferId,
      title,
      s.direction,
      peerName,
      s.recipientIp,
      s.status,
      s.totalBytes,
      s.bytesTransferred,
      s.files.length,
      durationSec,
      avgBps,
      new Date(s.startedAt).toISOString(),
    ]
      .map(escapeCsvCell)
      .join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

export function isMacOsPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
}

export function formatShortcutLabel(keys: string, isMac = isMacOsPlatform()): string {
  return keys
    .replace(/Mod\+/g, isMac ? '⌘' : 'Ctrl+')
    .replace(/Shift\+/g, isMac ? '⇧' : 'Shift+');
}
