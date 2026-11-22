import React, { useRef, useState } from 'react';
import { YourDeviceCard } from '../components/dashboard/YourDeviceCard';
import { NearbyDevicesGrid } from '../components/dashboard/NearbyDevicesGrid';
import { QuickActions } from '../components/dashboard/QuickActions';
import { TransferOverview } from '../components/dashboard/TransferOverview';
import { DiscoveredDevice } from '../types/device';
import { ManualAddModal } from '../components/devices/ManualAddModal';
import { TargetDeviceSendModal } from '../components/devices/TargetDeviceSendModal';
import { PairingModal } from '../components/pairing/PairingModal';
import { QrScannerModal } from '../components/pairing/QrScannerModal';
import { NetworkStatusCard } from '../components/networking/NetworkStatusCard';
import { ConnectionDetailsModal } from '../components/networking/ConnectionDetailsModal';
import { SendFilesDropzone } from '../components/transfers/SendFilesDropzone';
import { IncomingTransferModal } from '../components/transfers/IncomingTransferModal';
import { TransferDetailsModal } from '../components/transfers/TransferDetailsModal';
import { useTransferStore } from '../stores/transferStore';
import { usePairingStore } from '../stores/pairingStore';
import { useConnectionStore } from '../stores/connectionStore';
import { usePerformanceStore } from '../stores/performanceStore';
import { PeerConnection } from '../types/networking';
import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Camera,
  FileText,
  Folder,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { formatBytes, formatChunkSize, formatDateTime, formatSpeed } from '../utils/formatters';

interface DashboardProps {
  onNavigateToTransfers: () => void;
  onNavigateToTrusted: () => void;
  onNavigateToHistory: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  onNavigateToTransfers,
  onNavigateToTrusted,
  onNavigateToHistory,
}) => {
  const [isManualAddOpen, setIsManualAddOpen] = useState(false);
  const [isPairModalOpen, setIsPairModalOpen] = useState(false);
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [selectedDeviceForSend, setSelectedDeviceForSend] = useState<DiscoveredDevice | null>(null);

  const quickFileRef = useRef<HTMLInputElement>(null);
  const quickFolderRef = useRef<HTMLInputElement>(null);

  const {
    transfers,
    addFiles,
    addFolderFromFileList,
    openTransferDetailsById,
  } = useTransferStore();
  const { pendingRequests, trustedDevices, acceptRequest, rejectRequest } = usePairingStore();
  const { selectedConnection, setSelectedConnection } = useConnectionStore();
  const { networkThroughput, performanceMetrics } = usePerformanceStore();

  const activeRequest = pendingRequests[0] || null;
  const recentTransfers = transfers.slice(0, 6);

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 lg:space-y-8">
      <input
        ref={quickFileRef}
        type="file"
        multiple
        className="hidden"
        onChange={async (e) => {
          if (e.target.files?.length) {
            await addFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={quickFolderRef}
        type="file"
        multiple
        className="hidden"
        {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        onChange={async (e) => {
          if (e.target.files?.length) {
            await addFolderFromFileList(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Pending Pairing Request Banner */}
      {activeRequest && (
        <div className="p-4 rounded-xl border border-cyan-500/40 bg-cyan-500/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-neutral-900 dark:text-white">
                Pairing Request from {activeRequest.fromDeviceName}
              </h4>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">
                Visual code: <span className="font-mono font-bold">{activeRequest.verificationCode}</span> · IP: {activeRequest.fromIpAddress}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => rejectRequest(activeRequest.requestId)}
              className="px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
            >
              Reject
            </button>
            <button
              type="button"
              onClick={() => acceptRequest(activeRequest.requestId)}
              className="px-4 py-1.5 text-xs font-medium rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 hover:bg-neutral-800 transition-colors shadow-xs"
            >
              Accept &amp; Trust
            </button>
          </div>
        </div>
      )}

      {/* Top Section: Device Info + Network & Performance */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <YourDeviceCard />
        <NetworkStatusCard onOpenDetails={(conn: PeerConnection) => setSelectedConnection(conn)} />
      </section>

      {/* Network Performance + QR Pairing + Trusted Summary Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Network Performance Telemetry Card */}
        <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-500" />
              Network Performance
            </span>
            <span className="text-[11px] font-mono capitalize text-neutral-500">
              {networkThroughput?.networkQuality || 'good'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-neutral-500 block">Current Throughput</span>
              <span className="font-mono tabular-nums text-sm font-semibold text-neutral-900 dark:text-white">
                {formatSpeed(performanceMetrics?.combinedThroughputBps ?? 0)}
              </span>
            </div>
            <div>
              <span className="text-neutral-500 block">Chunk Window</span>
              <span className="font-mono tabular-nums text-sm font-semibold text-neutral-900 dark:text-white">
                {formatChunkSize(performanceMetrics?.currentChunkSizeBytes ?? 262144)}
              </span>
            </div>
          </div>
          <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-[11px] text-neutral-500 font-mono tabular-nums">
            <span>Latency: {networkThroughput?.averageLatencyMs ?? 0} ms</span>
            <span>Peak: {formatSpeed(performanceMetrics?.peakSpeedBps ?? 0)}</span>
          </div>
        </div>

        {/* Quick Pair CTA Card */}
        <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                <QrCode className="w-4 h-4 text-cyan-500" />
                QR Code Pairing
              </span>
              <span className="text-[11px] font-mono text-neutral-400">Ed25519</span>
            </div>
            <p className="text-xs text-neutral-500">
              Generate a temporary QR code or scan a nearby Android/desktop device.
            </p>
          </div>

          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => setIsPairModalOpen(true)}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 hover:bg-neutral-800 transition-colors"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Show QR</span>
            </button>

            <button
              type="button"
              onClick={() => setIsScanModalOpen(true)}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Scan QR</span>
            </button>
          </div>
        </div>

        {/* Paired Devices Summary Card */}
        <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                  Trusted Peers
                </span>
              </div>
              <p className="text-xs text-neutral-500">
                <span className="font-bold text-neutral-900 dark:text-white font-mono tabular-nums">
                  {trustedDevices.length}
                </span>{' '}
                verified peer{trustedDevices.length === 1 ? '' : 's'} pinned.
              </p>
            </div>

            <button
              type="button"
              onClick={onNavigateToTrusted}
              className="flex items-center gap-1 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white transition-colors"
            >
              <span>Manage</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-1 text-xs">
            {trustedDevices.slice(0, 2).map((dev) => (
              <div key={dev.deviceId} className="flex items-center justify-between text-neutral-600 dark:text-neutral-400">
                <span className="font-medium text-neutral-900 dark:text-white truncate">{dev.name}</span>
                <span className="font-mono text-[11px] text-neutral-400">{dev.fingerprint}</span>
              </div>
            ))}
            {trustedDevices.length === 0 && (
              <span className="text-neutral-400 text-xs">No paired devices yet.</span>
            )}
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section>
        <QuickActions
          onSelectFiles={() => quickFileRef.current?.click()}
          onSelectFolder={() => quickFolderRef.current?.click()}
          onConnectDevice={() => setIsManualAddOpen(true)}
          onScanQr={() => setIsScanModalOpen(true)}
          onOpenTransfers={onNavigateToTransfers}
        />
      </section>

      {/* Send Files Dropzone Section */}
      <section>
        <SendFilesDropzone onTransferStarted={onNavigateToTransfers} />
      </section>

      {/* Nearby Devices Grid (Drag-drop target enabled) */}
      <section>
        <NearbyDevicesGrid
          onSendFilesToDevice={(device) => setSelectedDeviceForSend(device)}
          onOpenManualAdd={() => setIsManualAddOpen(true)}
          onNavigateToTransfers={onNavigateToTransfers}
        />
      </section>

      {/* Transfer Overview Metrics */}
      <section>
        <TransferOverview />
      </section>

      {/* Recent Transfers Compact Table */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
            Recent Transfers
          </h3>
          <button
            type="button"
            onClick={onNavigateToHistory}
            className="flex items-center gap-1 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
          >
            <span>View Full History</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 overflow-hidden">
          {recentTransfers.length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-500">
              No transfers yet. Drop files above or onto any nearby device card to begin.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 dark:bg-neutral-950/50 border-b border-neutral-200 dark:border-neutral-800 text-[11px] text-neutral-500">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">File / Folder</th>
                    <th className="py-2.5 px-4 font-medium">Type</th>
                    <th className="py-2.5 px-4 font-medium">Peer</th>
                    <th className="py-2.5 px-4 font-medium">Direction</th>
                    <th className="py-2.5 px-4 font-medium text-right">Size</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {recentTransfers.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => openTransferDetailsById(item.id)}
                      className="cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-medium text-neutral-900 dark:text-white max-w-[220px] truncate">
                        <span className="inline-flex items-center gap-2">
                          {item.isFolder ? (
                            <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          ) : (
                            <FileText className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                          )}
                          <span className="truncate">{item.name}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-neutral-500">
                        {item.isFolder ? 'Folder' : 'File'}
                      </td>
                      <td className="py-2.5 px-4 text-neutral-700 dark:text-neutral-300">
                        {item.peerDevice.name}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-400">
                          {item.direction === 'outgoing' ? (
                            <ArrowUpRight className="w-3.5 h-3.5 text-cyan-500" />
                          ) : (
                            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-500" />
                          )}
                          {item.direction === 'outgoing' ? 'Sent' : 'Received'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                        {formatBytes(item.size)}
                      </td>
                      <td className="py-2.5 px-4 capitalize font-medium text-neutral-700 dark:text-neutral-300">
                        {item.status.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2.5 px-4 text-right text-neutral-500 font-mono tabular-nums">
                        {formatDateTime(item.startedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Modals */}
      <ManualAddModal isOpen={isManualAddOpen} onClose={() => setIsManualAddOpen(false)} />
      <PairingModal isOpen={isPairModalOpen} onClose={() => setIsPairModalOpen(false)} />
      <QrScannerModal isOpen={isScanModalOpen} onClose={() => setIsScanModalOpen(false)} />
      <ConnectionDetailsModal
        connection={selectedConnection}
        isOpen={!!selectedConnection}
        onClose={() => setSelectedConnection(null)}
      />
      <IncomingTransferModal />
      <TransferDetailsModal />

      {/* Target Device Real Send Modal */}
      <TargetDeviceSendModal
        device={selectedDeviceForSend}
        onClose={() => setSelectedDeviceForSend(null)}
        onTransferStarted={onNavigateToTransfers}
      />
    </div>
  );
};
