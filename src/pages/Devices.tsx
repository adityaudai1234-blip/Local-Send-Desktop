import React, { useMemo, useState } from 'react';
import {
  LayoutGrid,
  Link,
  List,
  Network,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Server,
  ShieldCheck,
  Unlink,
  UploadCloud,
} from 'lucide-react';
import { useDeviceStore } from '../stores/deviceStore';
import { useConnectionStore } from '../stores/connectionStore';
import { usePairingStore } from '../stores/pairingStore';
import { useTransferStore } from '../stores/transferStore';
import { useAppStore } from '../stores/appStore';
import { PlatformIcon } from '../components/common/PlatformIcon';
import { formatRelativeTime } from '../utils/formatters';
import { ManualAddModal } from '../components/devices/ManualAddModal';
import { TargetDeviceSendModal } from '../components/devices/TargetDeviceSendModal';
import { DropConfirmModal, DropPayloadPreview } from '../components/devices/DropConfirmModal';
import { extractDroppedItems } from '../utils/dropScanner';
import {
  DeviceConnectionFilter,
  DeviceSortMode,
  DeviceTrustFilter,
  filterAndSortDevices,
  formatShortcutLabel,
} from '../utils/desktopHelpers';
import { DiscoveredDevice } from '../types/device';
import {
  Button,
  Dropdown,
  EmptyState,
  FilterPanel,
  PageHeader,
  SearchInput,
  Tabs,
} from '../components/ui';

interface DevicesProps {
  onNavigateToTransfers?: () => void;
}

export const Devices: React.FC<DevicesProps> = ({ onNavigateToTransfers }) => {
  const { discoveredDevices, networkInterfaces, isSearching, refreshDevices } = useDeviceStore();
  const { connections, connectDevice, disconnectDevice } = useConnectionStore();
  const { trustedDevices } = usePairingStore();
  const { addFiles, addScannedFolder, startTransferToDevices, isLoading } = useTransferStore();
  const { searchFocusCounter, setSelectedDeviceDetailsId } = useAppStore();

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [connectionFilter, setConnectionFilter] = useState<DeviceConnectionFilter>('all');
  const [trustFilter, setTrustFilter] = useState<DeviceTrustFilter>('all');
  const [sortBy, setSortBy] = useState<DeviceSortMode>('status');

  const [isManualAddOpen, setIsManualAddOpen] = useState(false);
  const [sendTargetDevice, setSendTargetDevice] = useState<DiscoveredDevice | null>(null);
  const [dragHoverId, setDragHoverId] = useState<string | null>(null);
  const [dropPayload, setDropPayload] = useState<DropPayloadPreview | null>(null);

  const connectedIds = useMemo(
    () =>
      new Set(
        Object.values(connections)
          .filter((c) => c.state === 'connected')
          .map((c) => c.deviceId)
      ),
    [connections]
  );

  const trustedIds = useMemo(
    () => new Set(trustedDevices.map((d) => d.deviceId)),
    [trustedDevices]
  );

  const filteredDevices = useMemo(
    () =>
      filterAndSortDevices({
        devices: discoveredDevices,
        searchQuery,
        platformFilter,
        connectionFilter,
        trustFilter,
        sortBy,
        connectedIds,
        trustedIds,
      }),
    [
      discoveredDevices,
      searchQuery,
      platformFilter,
      connectionFilter,
      trustFilter,
      sortBy,
      connectedIds,
      trustedIds,
    ]
  );

  const platformTabs = [
    { id: 'all', label: 'All Platforms' },
    { id: 'android', label: 'Android' },
    { id: 'macos', label: 'macOS' },
    { id: 'windows', label: 'Windows' },
    { id: 'linux', label: 'Linux' },
  ];

  const handleDropOnDevice = async (e: React.DragEvent, device: DiscoveredDevice) => {
    e.preventDefault();
    e.stopPropagation();
    setDragHoverId(null);
    const extracted = await extractDroppedItems(e.dataTransfer);
    if (extracted.files.length === 0 && extracted.folders.length === 0) return;
    setDropPayload({
      device,
      files: extracted.files,
      folders: extracted.folders,
    });
  };

  const handleConfirmDrop = async () => {
    if (!dropPayload) return;
    if (dropPayload.files.length > 0) await addFiles(dropPayload.files);
    for (const folder of dropPayload.folders) await addScannedFolder(folder);
    await startTransferToDevices([dropPayload.device]);
    setDropPayload(null);
    onNavigateToTransfers?.();
  };

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Nearby Devices"
        description="Discover compatible clients on your local Wi-Fi or Ethernet subnet. Drag files directly onto any device card to send."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-0.5">
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                    : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'list'
                    ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                    : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>

            <Button
              variant="outline"
              loading={isSearching}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => refreshDevices()}
            >
              Scan Network
            </Button>
            <Button
              variant="primary"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setIsManualAddOpen(true)}
            >
              Add Device
            </Button>
          </>
        }
      />

      {/* Search & Multi-Faceted Filter Bar */}
      <FilterPanel>
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search by device name, model, IP, or device ID..."
          ariaLabel="Search nearby devices"
          focusSignal={searchFocusCounter}
          shortcutHint={formatShortcutLabel('Mod+F')}
        />

        <div className="flex flex-wrap items-center gap-2">
          <Dropdown
            ariaLabel="Filter by connection status"
            value={connectionFilter}
            onChange={(v) => setConnectionFilter(v as DeviceConnectionFilter)}
            options={[
              { value: 'all', label: 'All Links' },
              { value: 'connected', label: 'Connected' },
              { value: 'disconnected', label: 'Disconnected' },
            ]}
          />
          <Dropdown
            ariaLabel="Filter by trust status"
            value={trustFilter}
            onChange={(v) => setTrustFilter(v as DeviceTrustFilter)}
            options={[
              { value: 'all', label: 'All Trust Levels' },
              { value: 'trusted', label: 'Trusted Only' },
              { value: 'untrusted', label: 'Untrusted Only' },
            ]}
          />
          <Dropdown
            ariaLabel="Sort devices"
            value={sortBy}
            onChange={(v) => setSortBy(v as DeviceSortMode)}
            options={[
              { value: 'status', label: 'Sort: Status' },
              { value: 'name', label: 'Sort: Name' },
              { value: 'recent', label: 'Sort: Last Seen' },
            ]}
          />
        </div>
      </FilterPanel>

      {/* Platform Segmented Tabs */}
      <Tabs
        tabs={platformTabs}
        activeId={platformFilter}
        onChange={setPlatformFilter}
        ariaLabel="Filter devices by platform"
      />

      {/* Diagnostic Strip */}
      <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="flex items-start gap-3">
          <Radio className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-neutral-900 dark:text-white block">
              mDNS Service Discovery
            </span>
            <span className="font-mono text-[11px] text-neutral-500">
              _beamdrop._tcp.local. (port 5353)
            </span>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Network className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-neutral-900 dark:text-white block">
              Primary Network Interface
            </span>
            <span className="text-[11px] text-neutral-500">
              {networkInterfaces.length > 0
                ? `${networkInterfaces[0].name} (${networkInterfaces[0].ipAddress})`
                : 'Scanning interfaces...'}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-neutral-900 dark:text-white block">
              Pinned Identity Protection
            </span>
            <span className="text-[11px] text-neutral-500">
              Ed25519 verification before trusted auto-accept
            </span>
          </div>
        </div>
      </div>

      {/* Devices List / Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-neutral-500">
          <span>
            Showing {filteredDevices.length} of {discoveredDevices.length} compatible device(s)
          </span>
          <span className="font-mono">Listening Port 53317</span>
        </div>

        {filteredDevices.length === 0 ? (
          <EmptyState
            icon={<Server className="w-5 h-5" />}
            title="No matching devices found"
            description="Adjust your search query or filters, scan the local network again, or add a peer directly by IP address."
            action={
              <>
                <Button variant="outline" size="sm" onClick={() => refreshDevices()}>
                  Scan Network
                </Button>
                <Button variant="primary" size="sm" onClick={() => setIsManualAddOpen(true)}>
                  Add Device by IP
                </Button>
              </>
            }
          />
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDevices.map((device) => {
              const isConnected = connectedIds.has(device.id);
              const isTrusted = trustedIds.has(device.id);
              const conn = connections[device.id];
              const isDrag = dragHoverId === device.id;

              return (
                <div
                  key={device.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (dragHoverId !== device.id) setDragHoverId(device.id);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragHoverId((prev) => (prev === device.id ? null : prev));
                  }}
                  onDrop={(e) => handleDropOnDevice(e, device)}
                  className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${
                    isDrag
                      ? 'border-cyan-500 ring-2 ring-cyan-500/30 bg-cyan-500/10'
                      : isConnected
                        ? 'border-emerald-500/40 bg-emerald-500/5 dark:bg-emerald-950/10'
                        : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 hover:border-neutral-300 dark:hover:border-neutral-700'
                  }`}
                >
                  {isDrag && (
                    <div className="mb-2 p-2 rounded-lg bg-cyan-500/15 text-[11px] font-medium text-cyan-700 dark:text-cyan-300 flex items-center gap-1.5">
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Drop files to send to {device.name}</span>
                    </div>
                  )}

                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedDeviceDetailsId(device.id)}
                        className="flex items-center gap-3 text-left min-w-0"
                      >
                        <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 shrink-0">
                          <PlatformIcon platform={device.platform} deviceType={device.deviceType} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-neutral-900 dark:text-white truncate hover:text-cyan-600 dark:hover:text-cyan-400">
                            {device.name}
                          </h4>
                          <p className="text-xs text-neutral-500 truncate">{device.deviceModel}</p>
                        </div>
                      </button>

                      <span
                        className={`text-[11px] font-medium flex items-center gap-1 shrink-0 ${
                          isConnected
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-neutral-500'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isConnected ? 'bg-emerald-500' : 'bg-neutral-400'
                          }`}
                        />
                        {isConnected ? `Linked${conn?.latencyMs ? ` (${conn.latencyMs}ms)` : ''}` : isTrusted ? 'Trusted' : 'Online'}
                      </span>
                    </div>

                    <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs">
                      <span className="font-mono tabular-nums text-neutral-600 dark:text-neutral-400">
                        {device.ipAddress}:{device.port}
                      </span>
                      <span className="text-neutral-400 text-[11px]">
                        {formatRelativeTime(device.lastSeen)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      className="flex-1"
                      leftIcon={<Send className="w-3 h-3" />}
                      onClick={() => setSendTargetDevice(device)}
                    >
                      Send
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={isConnected ? <Unlink className="w-3 h-3" /> : <Link className="w-3 h-3" />}
                      onClick={() =>
                        isConnected
                          ? disconnectDevice(device.id)
                          : connectDevice({
                              id: device.id,
                              name: device.name,
                              platform: device.platform,
                              ipAddress: device.ipAddress,
                              port: device.port,
                            })
                      }
                    >
                      {isConnected ? 'Disconnect' : 'Connect'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setSelectedDeviceDetailsId(device.id)}
                    >
                      Details
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 dark:bg-neutral-950/50 border-b border-neutral-200 dark:border-neutral-800 text-[11px] text-neutral-500">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Device</th>
                    <th className="py-2.5 px-4 font-medium">Endpoint</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium">Last Seen</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {filteredDevices.map((device) => {
                    const isConnected = connectedIds.has(device.id);
                    const isTrusted = trustedIds.has(device.id);
                    return (
                      <tr
                        key={device.id}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragHoverId(device.id);
                        }}
                        onDragLeave={() => setDragHoverId((prev) => (prev === device.id ? null : prev))}
                        onDrop={(e) => handleDropOnDevice(e, device)}
                        className={`hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors ${
                          dragHoverId === device.id ? 'bg-cyan-500/10' : ''
                        }`}
                      >
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => setSelectedDeviceDetailsId(device.id)}
                            className="flex items-center gap-3 text-left"
                          >
                            <div className="w-8 h-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center shrink-0">
                              <PlatformIcon platform={device.platform} deviceType={device.deviceType} className="w-4 h-4" />
                            </div>
                            <div>
                              <span className="font-semibold text-neutral-900 dark:text-white block hover:text-cyan-600 dark:hover:text-cyan-400">
                                {device.name}
                              </span>
                              <span className="text-[11px] text-neutral-500">{device.deviceModel}</span>
                            </div>
                          </button>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-neutral-600 dark:text-neutral-400">
                          {device.ipAddress}:{device.port}
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-neutral-700 dark:text-neutral-300 font-medium">
                            {isConnected ? 'Connected' : isTrusted ? 'Trusted' : 'Discovered'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-neutral-500">
                          {formatRelativeTime(device.lastSeen)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => setSendTargetDevice(device)}
                            >
                              Send
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedDeviceDetailsId(device.id)}
                            >
                              Details
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Network Interfaces */}
      <div className="space-y-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
        <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
          Local Network Interfaces
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {networkInterfaces.map((iface, i) => (
            <div
              key={i}
              className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 text-xs"
            >
              <div className="flex items-center justify-between text-neutral-500 mb-1">
                <span className="font-medium text-neutral-900 dark:text-white">{iface.name}</span>
                {iface.isDefault && (
                  <span className="text-[10px] font-mono text-cyan-600 dark:text-cyan-400">Default</span>
                )}
              </div>
              <span className="font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                {iface.ipAddress}
              </span>
            </div>
          ))}
        </div>
      </div>

      <ManualAddModal isOpen={isManualAddOpen} onClose={() => setIsManualAddOpen(false)} />
      <TargetDeviceSendModal
        device={sendTargetDevice}
        onClose={() => setSendTargetDevice(null)}
        onTransferStarted={onNavigateToTransfers}
      />
      <DropConfirmModal
        payload={dropPayload}
        isSending={isLoading}
        onConfirm={handleConfirmDrop}
        onCancel={() => setDropPayload(null)}
      />
    </div>
  );
};
