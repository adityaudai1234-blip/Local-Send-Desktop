import React, { useState, useEffect, useMemo } from 'react';
import {
  Pause,
  Play,
  X,
  ArrowUpRight,
  ArrowDownLeft,
  File,
  Folder,
  CheckCircle2,
  Trash2,
  Radio,
  RotateCcw,
  RefreshCw,
  HardDriveDownload,
  Gauge,
  Wifi,
  Cpu,
  SlidersHorizontal,
  ExternalLink,
  FileText,
  CheckSquare,
  Square,
} from 'lucide-react';
import { useTransferStore } from '../stores/transferStore';
import { usePerformanceStore } from '../stores/performanceStore';
import { formatBytes, formatChunkSize, formatEta, formatSpeed } from '../utils/formatters';
import { TransferDetailsModal } from '../components/transfers/TransferDetailsModal';
import { IncomingTransferModal } from '../components/transfers/IncomingTransferModal';
import { ThroughputGraph } from '../components/transfers/ThroughputGraph';
import { Button, Dropdown, EmptyState, PageHeader, ProgressBar, Tabs } from '../components/ui';
import { isTauriEnvironment, tauriBridge } from '../services/tauriBridge';
import { TransferPriority } from '../types/transfer';

type TransferStatusTab = 'all' | 'active' | 'queued' | 'completed' | 'failed';
const INITIAL_VISIBLE_LIMIT = 25;

export const Transfers: React.FC = () => {
  const {
    transfers,
    historySessions,
    downloadDirectory,
    queueItems,
    backgroundStatus,
    recoverableTransfers,
    pauseTransfer,
    resumeTransfer,
    cancelTransfer,
    cancelAllTransfers,
    pauseAllTransfers,
    resumeAllTransfers,
    changeTransferPriority,
    retryTransfer,
    removeTransfer,
    recoverTransfer,
    loadQueue,
    loadBackgroundStatus,
    loadRecoverableTransfers,
    clearAllHistory,
    openTransferDetailsById,
    simulateIncomingProposal,
    showNotification,
  } = useTransferStore();

  const {
    performanceMetrics,
    networkThroughput,
    diskThroughput,
    resourceUsage,
    queueMetrics,
    optimizationSettings,
    historyPoints,
    graphPaused,
    refreshAll: refreshPerformance,
    optimizeQueue,
    toggleGraphPaused,
    clearGraphHistory,
  } = usePerformanceStore();

  const [filter, setFilter] = useState<TransferStatusTab>('all');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'outgoing' | 'incoming'>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_VISIBLE_LIMIT);
  const [optimizing, setOptimizing] = useState(false);

  useEffect(() => {
    loadQueue();
    loadBackgroundStatus();
    loadRecoverableTransfers();
    refreshPerformance();
  }, [loadQueue, loadBackgroundStatus, loadRecoverableTransfers, refreshPerformance]);

  const queuePosMap = useMemo(
    () => new Map(queueItems.map((q) => [q.transferId, q.queuePosition])),
    [queueItems]
  );

  const filteredTransfers = useMemo(() => {
    return transfers.filter((t) => {
      if (directionFilter !== 'all' && t.direction !== directionFilter) {
        return false;
      }
      if (filter === 'active') {
        return ['transferring', 'paused', 'waiting_for_approval', 'preparing', 'connecting'].includes(
          t.status
        );
      }
      if (filter === 'queued') {
        return t.status === 'queued';
      }
      if (filter === 'completed') return t.status === 'completed';
      if (filter === 'failed') return t.status === 'failed' || t.status === 'cancelled';
      return true;
    });
  }, [transfers, filter, directionFilter]);

  const visibleTransfers = useMemo(
    () => filteredTransfers.slice(0, visibleLimit),
    [filteredTransfers, visibleLimit]
  );

  const activeCount = transfers.filter((t) =>
    ['transferring', 'queued', 'paused', 'waiting_for_approval', 'preparing'].includes(t.status)
  ).length;
  const queuedCount = transfers.filter((t) => t.status === 'queued').length;
  const completedCount = transfers.filter((t) => t.status === 'completed').length;
  const failedCount = transfers.filter((t) => t.status === 'failed' || t.status === 'cancelled').length;
  const pausedCount = transfers.filter((t) => t.status === 'paused').length;
  const transferringCount = transfers.filter(
    (t) => t.status === 'transferring' || t.status === 'queued'
  ).length;

  const allVisibleSelected =
    visibleTransfers.length > 0 && visibleTransfers.every((t) => selectedIds.has(t.id));

  const toggleSelectItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleTransfers.map((t) => t.id)));
    }
  };

  const selectedTransfers = transfers.filter((t) => selectedIds.has(t.id));

  const handleBulkPause = async () => {
    for (const item of selectedTransfers) {
      if (item.status === 'transferring' || item.status === 'queued') {
        await pauseTransfer(item.id);
      }
    }
    setSelectedIds(new Set());
  };

  const handleBulkResume = async () => {
    for (const item of selectedTransfers) {
      if (item.status === 'paused') {
        await resumeTransfer(item.id);
      }
    }
    setSelectedIds(new Set());
  };

  const handleBulkCancel = async () => {
    for (const item of selectedTransfers) {
      if (!['completed', 'failed', 'cancelled'].includes(item.status)) {
        await cancelTransfer(item.id);
      }
    }
    setSelectedIds(new Set());
  };

  const handleOpenFile = async (itemId: string) => {
    const target = transfers.find((t) => t.id === itemId);
    if (!target) return;
    const session = historySessions.find((s) => s.transferId === itemId);
    const base = session?.destinationDirectory || downloadDirectory || '~/Downloads/BeamDrop';
    const filePath = target.isFolder ? base : `${base}/${target.name}`;
    await tauriBridge.openReceivedFile(filePath);
    showNotification('info', 'Opening Item', target.name);
  };

  const handleRevealFolder = async (itemId: string) => {
    const session = historySessions.find((s) => s.transferId === itemId);
    await tauriBridge.revealReceivedFile(
      session?.destinationDirectory || downloadDirectory || '~/Downloads/BeamDrop'
    );
  };

  const handleOptimizeQueue = async () => {
    setOptimizing(true);
    try {
      await optimizeQueue();
      await loadQueue();
    } finally {
      setOptimizing(false);
    }
  };

  const netQualityColor =
    networkThroughput?.networkQuality === 'congested'
      ? 'text-rose-600 dark:text-rose-400'
      : networkThroughput?.networkQuality === 'degraded'
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-emerald-600 dark:text-emerald-400';

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Transfer Queue & Performance Monitor"
        description="Adaptive chunking, anti-starvation queue scheduling, batch controls, real-time throughput metrics, and session recovery."
        actions={
          <>
            {!isTauriEnvironment() && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Radio className="w-3.5 h-3.5 text-cyan-500" />}
                onClick={simulateIncomingProposal}
              >
                Simulate Incoming
              </Button>
            )}

            {transferringCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Pause className="w-3.5 h-3.5 text-amber-500" />}
                onClick={pauseAllTransfers}
              >
                Pause All
              </Button>
            )}

            {pausedCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Play className="w-3.5 h-3.5 text-cyan-500" />}
                onClick={resumeAllTransfers}
              >
                Resume All ({pausedCount})
              </Button>
            )}

            {activeCount > 0 && (
              <Button
                variant="danger"
                size="sm"
                onClick={cancelAllTransfers}
              >
                Cancel All ({activeCount})
              </Button>
            )}

            <Button
              variant="ghost"
              size="sm"
              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
              onClick={clearAllHistory}
            >
              Clear Completed
            </Button>
          </>
        }
      />

      {/* Phase 7: Network Performance & Transfer Performance Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wifi className="w-4 h-4 text-cyan-500" />
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                Network Performance
              </h3>
            </div>
            <span className={`text-xs font-medium capitalize ${netQualityColor}`}>
              {networkThroughput?.networkQuality || 'good'} link
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-neutral-500 block">Upload</span>
              <span className="font-mono tabular-nums text-sm font-semibold text-neutral-900 dark:text-white">
                {formatSpeed(networkThroughput?.uploadBps ?? 0)}
              </span>
            </div>
            <div>
              <span className="text-neutral-500 block">Download</span>
              <span className="font-mono tabular-nums text-sm font-semibold text-neutral-900 dark:text-white">
                {formatSpeed(networkThroughput?.downloadBps ?? 0)}
              </span>
            </div>
            <div>
              <span className="text-neutral-500 block">Peak Speed</span>
              <span className="font-mono tabular-nums text-sm font-semibold text-neutral-900 dark:text-white">
                {formatSpeed(performanceMetrics?.peakSpeedBps ?? 0)}
              </span>
            </div>
            <div>
              <span className="text-neutral-500 block">Latency</span>
              <span className="font-mono tabular-nums text-sm font-semibold text-neutral-900 dark:text-white">
                {networkThroughput?.averageLatencyMs ?? 0} ms
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500 font-mono tabular-nums">
            <span>
              Interface: {networkThroughput?.interfaceIp || '127.0.0.1'} ·{' '}
              {networkThroughput?.activeConnections ?? 0} peer(s)
            </span>
            <span>
              TX {formatBytes(networkThroughput?.totalTxBytes ?? 0)} / RX{' '}
              {formatBytes(networkThroughput?.totalRxBytes ?? 0)}
            </span>
          </div>
        </section>

        <section className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-emerald-500" />
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                Transfer Engine Performance
              </h3>
            </div>
            <span className="text-xs font-mono tabular-nums text-neutral-500">
              {optimizationSettings.adaptiveChunkingEnabled ? 'Adaptive' : 'Fixed'} ·{' '}
              {formatChunkSize(
                performanceMetrics?.currentChunkSizeBytes ??
                  optimizationSettings.defaultChunkSizeKb * 1024
              )}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-neutral-500 block">Active / Queued</span>
              <span className="font-mono tabular-nums text-sm font-semibold text-neutral-900 dark:text-white">
                {performanceMetrics?.activeTransfers ?? 0} /{' '}
                {performanceMetrics?.queuedTransfers ?? 0}
              </span>
            </div>
            <div>
              <span className="text-neutral-500 block">Disk Write</span>
              <span className="font-mono tabular-nums text-sm font-semibold text-neutral-900 dark:text-white">
                {formatSpeed(diskThroughput?.writeBps ?? 0)}
              </span>
            </div>
            <div>
              <span className="text-neutral-500 block">Buffer Memory</span>
              <span className="font-mono tabular-nums text-sm font-semibold text-neutral-900 dark:text-white">
                {formatBytes(resourceUsage?.bufferMemoryBytes ?? 0)}
              </span>
            </div>
            <div>
              <span className="text-neutral-500 block">Retries / Failures</span>
              <span className="font-mono tabular-nums text-sm font-semibold text-neutral-900 dark:text-white">
                {performanceMetrics?.retryCount ?? 0} / {performanceMetrics?.failedCount ?? 0}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500 font-mono tabular-nums">
            <span>
              Slots {resourceUsage?.activeConcurrentTransfers ?? 0}/
              {resourceUsage?.maxConcurrentTransfers ?? optimizationSettings.maxConcurrentTransfers}{' '}
              · Handles {resourceUsage?.activeFileHandles ?? 0}
            </span>
            <span>
              {diskThroughput?.availableDiskBytes !== null &&
              diskThroughput?.availableDiskBytes !== undefined
                ? `Free Disk ${formatBytes(diskThroughput.availableDiskBytes)}`
                : `Write Buffer ${formatChunkSize(diskThroughput?.writeBufferSizeBytes ?? 262144)}`}
            </span>
          </div>
        </section>
      </div>

      {/* Real-Time Performance Graph */}
      {optimizationSettings.performanceGraphEnabled && (
        <ThroughputGraph
          points={historyPoints}
          currentUploadBps={networkThroughput?.uploadBps ?? 0}
          currentDownloadBps={networkThroughput?.downloadBps ?? 0}
          peakSpeedBps={performanceMetrics?.peakSpeedBps ?? 0}
          paused={graphPaused}
          onTogglePause={toggleGraphPaused}
          onClear={clearGraphHistory}
        />
      )}

      {/* Background Queue & Tray Banner */}
      {backgroundStatus &&
        (backgroundStatus.activeTransfersCount > 0 ||
          backgroundStatus.pausedTransfersCount > 0) && (
          <div className="p-3.5 rounded-xl border border-cyan-500/30 bg-cyan-500/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <HardDriveDownload className="w-4 h-4 text-cyan-500 shrink-0" />
              <div>
                <span className="font-semibold text-neutral-900 dark:text-white">
                  Background Transfer Engine Active
                </span>
                <span className="text-neutral-500 ml-2">
                  {backgroundStatus.activeTransfersCount} active ·{' '}
                  {backgroundStatus.pausedTransfersCount} paused ·{' '}
                  <span className="font-mono tabular-nums">
                    {formatSpeed(backgroundStatus.totalTransferSpeedBps)}
                  </span>{' '}
                  total throughput
                </span>
              </div>
            </div>
            <span className="text-[11px] font-mono text-cyan-600 dark:text-cyan-400">
              System Tray Synced While App Runs
            </span>
          </div>
        )}

      {/* Phase 7: Transfer Queue Overview Table */}
      {queueItems.length > 0 && (
        <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <SlidersHorizontal className="w-4 h-4 text-cyan-500" />
              <span className="font-semibold text-neutral-900 dark:text-white">
                Transfer Queue Overview
              </span>
              <span className="text-neutral-500 font-mono tabular-nums">
                · {queueItems.length} scheduled · {queueMetrics?.starvationBoostsApplied ?? 0}{' '}
                anti-starvation boosts
              </span>
            </div>

            <Button
              variant="outline"
              size="sm"
              loading={optimizing}
              onClick={handleOptimizeQueue}
            >
              Optimize Queue
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-200 dark:border-neutral-800 text-[11px] uppercase tracking-wider text-neutral-500 bg-neutral-50/70 dark:bg-neutral-950/30">
                <tr>
                  <th className="py-2.5 px-4 font-medium">#</th>
                  <th className="py-2.5 px-4 font-medium">Transfer</th>
                  <th className="py-2.5 px-4 font-medium">Destination</th>
                  <th className="py-2.5 px-4 font-medium text-right">Size</th>
                  <th className="py-2.5 px-4 font-medium">Priority</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">ETA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {queueItems.map((q) => (
                  <tr
                    key={q.transferId}
                    className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums text-neutral-500">
                      #{q.queuePosition}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-neutral-900 dark:text-white max-w-[200px] truncate">
                      {q.rootName}
                    </td>
                    <td className="py-2.5 px-4 text-neutral-600 dark:text-neutral-400">
                      {q.recipientName}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                      {formatBytes(q.totalBytes)}
                    </td>
                    <td className="py-2.5 px-4 capitalize font-medium text-neutral-700 dark:text-neutral-300">
                      <select
                        aria-label={`Priority for ${q.rootName}`}
                        value={q.priority}
                        onChange={(e) =>
                          changeTransferPriority(q.transferId, e.target.value as TransferPriority)
                        }
                        className="px-2 py-0.5 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs"
                      >
                        <option value="low">Low</option>
                        <option value="normal">Normal</option>
                        <option value="high">High</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-4 capitalize text-neutral-600 dark:text-neutral-400">
                      {q.status.replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-neutral-500">
                      {q.status === 'transferring'
                        ? formatEta(
                            q.estimatedSecondsRemaining,
                            q.estimatedSecondsRemaining !== undefined
                          )
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Interrupted Transfer Recovery Banner */}
      {recoverableTransfers.length > 0 && (
        <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
              <RefreshCw className="w-4 h-4" />
              <span>Interrupted Transfers Detected ({recoverableTransfers.length})</span>
            </div>
            <span className="text-[11px] text-amber-700 dark:text-amber-400">
              Verified against trusted vault &amp; .part files
            </span>
          </div>

          <div className="space-y-2">
            {recoverableTransfers.map((rec) => (
              <div
                key={rec.transferId}
                className="p-3 rounded-lg bg-white/80 dark:bg-neutral-900/70 border border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-neutral-900 dark:text-white truncate">
                    {rec.rootName}
                  </p>
                  <p className="text-[11px] text-neutral-500 font-mono tabular-nums">
                    Peer: {rec.peerDeviceName} · {formatBytes(rec.bytesTransferred)} /{' '}
                    {formatBytes(rec.totalBytes)} · {rec.reason}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {rec.canResume && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => recoverTransfer(rec.transferId, false)}
                    >
                      Resume Session
                    </Button>
                  )}
                  {rec.canRetryFresh && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => recoverTransfer(rec.transferId, true)}
                    >
                      Retry Fresh
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter Tabs + Multi-Select Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs
            ariaLabel="Filter transfers by status"
            activeId={filter}
            onChange={(id) => {
              setFilter(id as TransferStatusTab);
              setSelectedIds(new Set());
              setVisibleLimit(INITIAL_VISIBLE_LIMIT);
            }}
            tabs={[
              { id: 'all', label: 'All', count: transfers.length },
              { id: 'active', label: 'Active', count: activeCount },
              { id: 'queued', label: 'Queued', count: queuedCount },
              { id: 'completed', label: 'Completed', count: completedCount },
              { id: 'failed', label: 'Failed', count: failedCount },
            ]}
          />

          <Dropdown
            ariaLabel="Filter by direction"
            value={directionFilter}
            onChange={(v) => setDirectionFilter(v as 'all' | 'outgoing' | 'incoming')}
            options={[
              { value: 'all', label: 'All Directions' },
              { value: 'outgoing', label: 'Outgoing' },
              { value: 'incoming', label: 'Incoming' },
            ]}
          />
        </div>

        {/* Batch Action Controls */}
        {visibleTransfers.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={toggleSelectAllVisible}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800"
            >
              {allVisibleSelected ? (
                <CheckSquare className="w-3.5 h-3.5 text-cyan-500" />
              ) : (
                <Square className="w-3.5 h-3.5 text-neutral-400" />
              )}
              <span>{allVisibleSelected ? 'Deselect All' : 'Select All'}</span>
            </button>

            {selectedIds.size > 0 && (
              <>
                <span className="font-mono text-[11px] text-neutral-500">
                  {selectedIds.size} selected
                </span>
                <Button size="sm" variant="outline" onClick={handleBulkPause}>
                  Pause Selected
                </Button>
                <Button size="sm" variant="outline" onClick={handleBulkResume}>
                  Resume Selected
                </Button>
                <Button size="sm" variant="danger" onClick={handleBulkCancel}>
                  Cancel Selected
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Transfers List */}
      <div className="space-y-3">
        {filteredTransfers.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="w-5 h-5" />}
            title="No transfers in this view"
            description="Drop files or folders anywhere on BeamDrop, or click “Simulate Incoming” above to test verification."
          />
        ) : (
          <div className="space-y-3">
            {visibleTransfers.map((item) => {
              const isOutgoing = item.direction === 'outgoing';
              const isPaused = item.status === 'paused';
              const isCompleted = item.status === 'completed';
              const isFailed = item.status === 'failed' || item.status === 'cancelled';
              const isTransferring = item.status === 'transferring' || item.status === 'queued';
              const queuePos = queuePosMap.get(item.id) || item.queuePosition;
              const remainingBytes = Math.max(0, item.size - item.bytesTransferred);
              const isSelected = selectedIds.has(item.id);

              return (
                <div
                  key={item.id}
                  className={`p-5 rounded-xl border bg-white dark:bg-neutral-900/70 space-y-3 transition-colors ${
                    isSelected
                      ? 'border-cyan-500/60 bg-cyan-500/5 dark:bg-cyan-950/15'
                      : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectItem(item.id)}
                        aria-label={`Select transfer ${item.name}`}
                        className="mt-2.5 w-4 h-4 rounded text-cyan-600 shrink-0"
                      />

                      <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center text-neutral-700 dark:text-neutral-300 shrink-0">
                        {item.isFolder ? (
                          <Folder className="w-5 h-5 text-amber-500" />
                        ) : (
                          <File className="w-5 h-5" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-semibold text-neutral-900 dark:text-white truncate">
                            {item.name}
                          </h4>
                          {queuePos !== undefined && !isCompleted && !isFailed && (
                            <span className="text-[11px] font-mono tabular-nums text-neutral-500">
                              · Queue #{queuePos}
                            </span>
                          )}
                          <span className="flex items-center gap-1 text-[11px] font-medium text-neutral-500 shrink-0">
                            {isOutgoing ? (
                              <ArrowUpRight className="w-3.5 h-3.5 text-cyan-500" />
                            ) : (
                              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-500" />
                            )}
                            {isOutgoing ? 'Sending' : 'Receiving'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 mt-0.5">
                          <span>Peer: {item.peerDevice.name}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatBytes(item.size)}</span>
                          {item.filesCount && item.filesCount > 1 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{item.filesCount} items</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                            {isCompleted
                              ? 'Verified (SHA-256)'
                              : isPaused
                                ? 'Paused'
                                : isFailed
                                  ? item.status === 'cancelled'
                                    ? 'Cancelled'
                                    : 'Failed'
                                  : formatSpeed(item.speed)}
                          </span>
                          {isTransferring && (
                            <>
                              {item.peakSpeedBps ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[11px] font-mono tabular-nums text-neutral-400">
                                    Peak {formatSpeed(item.peakSpeedBps)}
                                  </span>
                                </>
                              ) : null}
                              <span aria-hidden="true">·</span>
                              <span className="text-[11px] text-neutral-400 font-mono tabular-nums">
                                ETA {formatEta(item.etaSeconds, item.reliableEta ?? true)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action & Priority Controls */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {!isCompleted && !isFailed && (
                        <div className="flex items-center gap-1 mr-1">
                          <Gauge className="w-3.5 h-3.5 text-neutral-400" />
                          <select
                            aria-label="Transfer priority"
                            value={item.priority || 'normal'}
                            onChange={(e) =>
                              changeTransferPriority(item.id, e.target.value as TransferPriority)
                            }
                            className="text-[11px] font-medium px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 focus:outline-hidden"
                          >
                            <option value="low">Low</option>
                            <option value="normal">Normal</option>
                            <option value="high">High</option>
                          </select>
                        </div>
                      )}

                      {isTransferring && (
                        <button
                          type="button"
                          onClick={() => pauseTransfer(item.id)}
                          className="p-2 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                          title="Pause transfer"
                          aria-label={`Pause ${item.name}`}
                        >
                          <Pause className="w-4 h-4 fill-current" />
                        </button>
                      )}

                      {isPaused && (
                        <button
                          type="button"
                          onClick={() => resumeTransfer(item.id)}
                          className="p-2 rounded-lg text-cyan-600 dark:text-cyan-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                          title="Resume transfer"
                          aria-label={`Resume ${item.name}`}
                        >
                          <Play className="w-4 h-4 fill-current" />
                        </button>
                      )}

                      {!isCompleted && !isFailed && (
                        <button
                          type="button"
                          onClick={() => cancelTransfer(item.id)}
                          className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="Cancel transfer"
                          aria-label={`Cancel ${item.name}`}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}

                      {isCompleted && !item.isFolder && (
                        <button
                          type="button"
                          onClick={() => handleOpenFile(item.id)}
                          className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                          title="Open File"
                          aria-label={`Open file ${item.name}`}
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {isCompleted && (
                        <button
                          type="button"
                          onClick={() => handleRevealFolder(item.id)}
                          className="p-1.5 rounded-lg text-neutral-500 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                          title="Reveal Folder"
                          aria-label={`Reveal destination folder for ${item.name}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {isFailed && (
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                          onClick={() => retryTransfer(item.id)}
                        >
                          Retry
                        </Button>
                      )}

                      {(isCompleted || isFailed) && (
                        <button
                          type="button"
                          onClick={() => removeTransfer(item.id)}
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors"
                          title="Dismiss from queue view"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openTransferDetailsById(item.id)}
                      >
                        Details
                      </Button>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5">
                    <ProgressBar
                      value={item.progress}
                      tone={
                        isCompleted
                          ? 'success'
                          : isFailed
                            ? 'danger'
                            : isPaused
                              ? 'warning'
                              : 'info'
                      }
                      label={`Transfer progress for ${item.name}`}
                    />

                    <div className="flex items-center justify-between text-[11px] text-neutral-500 font-mono tabular-nums">
                      <span>
                        {item.progress}%{' '}
                        {isCompleted
                          ? 'Complete'
                          : isPaused
                            ? 'Paused'
                            : isFailed
                              ? item.status
                              : 'Transferred'}
                        {isTransferring && remainingBytes > 0
                          ? ` · ${formatBytes(remainingBytes)} left`
                          : ''}
                      </span>
                      <span>
                        {formatBytes(item.bytesTransferred)} / {formatBytes(item.size)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredTransfers.length > visibleLimit && (
              <div className="pt-2 text-center">
                <Button
                  variant="outline"
                  onClick={() => setVisibleLimit((prev) => prev + INITIAL_VISIBLE_LIMIT)}
                >
                  Show more ({filteredTransfers.length - visibleLimit} remaining)
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Global Modals */}
      <IncomingTransferModal />
      <TransferDetailsModal />
    </div>
  );
};
