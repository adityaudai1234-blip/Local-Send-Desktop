import React, { useState } from 'react';
import {
  RefreshCw,
  Send,
  MoreVertical,
  Plus,
  WifiOff,
  Search,
  ShieldCheck,
  Link,
  Activity,
  UploadCloud,
} from 'lucide-react';
import { useDeviceStore } from '../../stores/deviceStore';
import { useConnectionStore } from '../../stores/connectionStore';
import { usePairingStore } from '../../stores/pairingStore';
import { useTransferStore } from '../../stores/transferStore';
import { useAppStore } from '../../stores/appStore';
import { DiscoveredDevice } from '../../types/device';
import { PlatformIcon } from '../common/PlatformIcon';
import { formatRelativeTime } from '../../utils/formatters';
import { ConnectionDetailsModal } from '../networking/ConnectionDetailsModal';
import { DropConfirmModal, DropPayloadPreview } from '../devices/DropConfirmModal';
import { extractDroppedItems } from '../../utils/dropScanner';
import { StatusIndicator } from '../ui';

interface NearbyDevicesGridProps {
  onSendFilesToDevice: (device: DiscoveredDevice) => void;
  onOpenManualAdd: () => void;
  onNavigateToTransfers?: () => void;
}

export const NearbyDevicesGrid: React.FC<NearbyDevicesGridProps> = ({
  onSendFilesToDevice,
  onOpenManualAdd,
  onNavigateToTransfers,
}) => {
  const { discoveredDevices, discoveryState, isSearching, refreshDevices } = useDeviceStore();
  const { connections, connectDevice, disconnectDevice, selectedConnection, setSelectedConnection } =
    useConnectionStore();
  const { trustedDevices } = usePairingStore();
  const { addFiles, addScannedFolder, startTransferToDevices, isLoading } = useTransferStore();
  const { setSelectedDeviceDetailsId } = useAppStore();

  const [dragHoverDeviceId, setDragHoverDeviceId] = useState<string | null>(null);
  const [dropPayload, setDropPayload] = useState<DropPayloadPreview | null>(null);

  const isDeviceTrusted = (deviceId: string) => trustedDevices.some((d) => d.deviceId === deviceId);
  const getDeviceConnection = (deviceId: string) => connections[deviceId] || null;

  const handleToggleConnection = async (device: DiscoveredDevice) => {
    const existing = getDeviceConnection(device.id);
    if (existing && (existing.state === 'connected' || existing.state === 'connecting')) {
      await disconnectDevice(device.id);
    } else {
      await connectDevice({
        id: device.id,
        name: device.name,
        platform: device.platform,
        ipAddress: device.ipAddress,
        port: device.port,
      });
    }
  };

  const handleDeviceDrop = async (e: React.DragEvent, device: DiscoveredDevice) => {
    e.preventDefault();
    e.stopPropagation();
    setDragHoverDeviceId(null);

    const extracted = await extractDroppedItems(e.dataTransfer);
    if (extracted.files.length === 0 && extracted.folders.length === 0) return;

    setDropPayload({
      device,
      files: extracted.files,
      folders: extracted.folders,
    });
  };

  const handleConfirmDropSend = async () => {
    if (!dropPayload) return;
    if (dropPayload.files.length > 0) {
      await addFiles(dropPayload.files);
    }
    for (const folder of dropPayload.folders) {
      await addScannedFolder(folder);
    }
    await startTransferToDevices([dropPayload.device]);
    setDropPayload(null);
    onNavigateToTransfers?.();
  };

  return (
    <>
      <div className="space-y-4">
        {/* Section Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
              Nearby Devices
            </h3>
            <StatusIndicator
              status={discoveryState.isActive ? 'connecting' : 'offline'}
              label={discoveryState.isActive ? 'Scanning LAN' : 'Scan Paused'}
              pulse={discoveryState.isActive}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refreshDevices()}
              disabled={isSearching}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSearching ? 'animate-spin text-cyan-500' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={onOpenManualAdd}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add IP</span>
            </button>
          </div>
        </div>

        {/* Searching Loading State */}
        {isSearching && discoveredDevices.length === 0 && (
          <div className="p-8 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-800 flex flex-col items-center justify-center text-center">
            <Search className="w-8 h-8 text-cyan-500 animate-pulse mb-3" />
            <h4 className="text-sm font-medium text-neutral-900 dark:text-white">
              Listening for mDNS Announcements
            </h4>
            <p className="text-xs text-neutral-500 mt-1 max-w-sm">
              Broadcasting on port 5353. Compatible devices running BeamDrop or LocalSend on this Wi-Fi network will appear automatically.
            </p>
          </div>
        )}

        {/* Empty State */}
        {!isSearching && discoveredDevices.length === 0 && (
          <div className="p-10 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 rounded-xl bg-neutral-200/50 dark:bg-neutral-800/80 flex items-center justify-center text-neutral-400 mb-3">
              <WifiOff className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-white">
              No Nearby Devices Found
            </h4>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm">
              Ensure target devices are connected to the same Wi-Fi subnet and have BeamDrop open.
            </p>
            <div className="flex items-center gap-3 mt-4">
              <button
                type="button"
                onClick={() => refreshDevices()}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors"
              >
                Scan Network
              </button>
              <button
                type="button"
                onClick={onOpenManualAdd}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                Enter IP Directly
              </button>
            </div>
          </div>
        )}

        {/* Device Cards Grid */}
        {discoveredDevices.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {discoveredDevices.map((device) => {
              const trusted = isDeviceTrusted(device.id);
              const conn = getDeviceConnection(device.id);
              const isConnected = conn?.state === 'connected';
              const isConnecting = conn?.state === 'connecting' || conn?.state === 'authenticating';
              const isReconnecting = conn?.state === 'reconnecting';
              const isDragTarget = dragHoverDeviceId === device.id;

              return (
                <div
                  key={device.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (dragHoverDeviceId !== device.id) setDragHoverDeviceId(device.id);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragHoverDeviceId((prev) => (prev === device.id ? null : prev));
                  }}
                  onDrop={(e) => handleDeviceDrop(e, device)}
                  className={`relative group p-4 rounded-xl border transition-all flex flex-col justify-between ${
                    isDragTarget
                      ? 'border-cyan-500 ring-2 ring-cyan-500/30 bg-cyan-500/10'
                      : isConnected
                        ? 'border-emerald-500/40 bg-emerald-500/5 dark:bg-emerald-950/10'
                        : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 hover:border-neutral-300 dark:hover:border-neutral-700'
                  }`}
                >
                  {isDragTarget && (
                    <div className="mb-2 p-2 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-[11px] font-medium text-cyan-700 dark:text-cyan-300 flex items-center gap-1.5">
                      <UploadCloud className="w-3.5 h-3.5 shrink-0" />
                      <span>Drop to send to {device.name}</span>
                    </div>
                  )}

                  <div>
                    {/* Top card bar */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center text-neutral-800 dark:text-neutral-200">
                        <PlatformIcon
                          platform={device.platform}
                          deviceType={device.deviceType}
                          className="w-5 h-5"
                        />
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isConnected ? (
                          <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Connected {conn.latencyMs ? `${conn.latencyMs}ms` : ''}
                          </span>
                        ) : isConnecting ? (
                          <span className="flex items-center gap-1 text-[11px] font-medium text-cyan-600 dark:text-cyan-400">
                            <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                            Connecting
                          </span>
                        ) : isReconnecting ? (
                          <span className="flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                            <Activity className="w-2.5 h-2.5 animate-pulse" />
                            Reconnecting
                          </span>
                        ) : trusted ? (
                          <span className="flex items-center gap-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                            Trusted
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-neutral-500">
                            Discovered
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedDeviceDetailsId(device.id)}
                          className="p-1 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                          aria-label={`View details for ${device.name}`}
                          title="View device details"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Device Name & Platform */}
                    <button
                      type="button"
                      onClick={() => setSelectedDeviceDetailsId(device.id)}
                      className="text-left w-full group/name"
                    >
                      <h4 className="text-sm font-semibold text-neutral-900 dark:text-white truncate group-hover/name:text-cyan-600 dark:group-hover/name:text-cyan-400 transition-colors">
                        {device.name}
                      </h4>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                        {device.deviceModel}
                      </p>
                    </button>

                    {/* IP Address and Last Seen */}
                    <div className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between text-xs">
                      <span className="font-mono tabular-nums text-neutral-600 dark:text-neutral-400 text-[11px]">
                        {device.ipAddress}:{device.port}
                      </span>
                      <span className="text-[11px] text-neutral-400">
                        {formatRelativeTime(device.lastSeen)}
                      </span>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="mt-4 pt-2 border-t border-neutral-100 dark:border-neutral-800 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSendFilesToDevice(device)}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors shadow-xs"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Files</span>
                    </button>

                    {isConnected ? (
                      <button
                        type="button"
                        onClick={() => setSelectedConnection(conn)}
                        className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors flex items-center gap-1"
                        title="View Live Network Metrics"
                      >
                        <Activity className="w-3.5 h-3.5" />
                        <span>Link</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleToggleConnection(device)}
                        disabled={isConnecting}
                        className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors flex items-center gap-1"
                        title="Establish Persistent AEAD Connection"
                      >
                        <Link className="w-3.5 h-3.5" />
                        <span>Connect</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Drop onto Device Confirmation */}
      <DropConfirmModal
        payload={dropPayload}
        isSending={isLoading}
        onConfirm={handleConfirmDropSend}
        onCancel={() => setDropPayload(null)}
      />

      {/* Connection Telemetry Modal */}
      <ConnectionDetailsModal
        connection={selectedConnection}
        isOpen={!!selectedConnection}
        onClose={() => setSelectedConnection(null)}
      />
    </>
  );
};
