import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  File,
  Folder,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ExternalLink,
  RotateCcw,
  Copy,
  Eye,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Download,
  FileText,
} from 'lucide-react';
import { useTransferStore } from '../stores/transferStore';
import { useAppStore } from '../stores/appStore';
import { formatBytes, formatDateTime, formatSpeed } from '../utils/formatters';
import {
  exportHistoryToCsv,
  filterHistorySessionsExtra,
  formatShortcutLabel,
  HistoryDateRange,
  HistoryFileTypeFilter,
} from '../utils/desktopHelpers';
import { tauriBridge } from '../services/tauriBridge';
import { Modal } from '../components/common/Modal';
import { TransferDetailsModal } from '../components/transfers/TransferDetailsModal';
import { Button, Dropdown, EmptyState, FilterPanel, PageHeader, SearchInput } from '../components/ui';
import { HistoryFilterOptions, TransferSession } from '../types/transfer';

const PAGE_SIZE = 12;

function downloadTextBlob(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const History: React.FC = () => {
  const {
    historySessions,
    statistics,
    loadHistory,
    loadStatistics,
    deleteHistoryEntry,
    clearAllHistory,
    retryTransfer,
    setSelectedTransferDetails,
    showNotification,
  } = useTransferStore();

  const { searchFocusCounter } = useAppStore();

  const [direction, setDirection] = useState<'all' | 'sent' | 'received'>('all');
  const [status, setStatus] = useState<'all' | 'completed' | 'failed' | 'cancelled'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'largest' | 'smallest' | 'success' | 'failed'>('newest');
  const [dateRange, setDateRange] = useState<HistoryDateRange>('all');
  const [deviceFilter, setDeviceFilter] = useState<string>('all');
  const [fileType, setFileType] = useState<HistoryFileTypeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    loadHistory({ direction, status, sortBy, searchQuery, limit: 200, offset: 0 });
    loadStatistics('all');
  }, [direction, status, sortBy, searchQuery, loadHistory, loadStatistics]);

  const peerOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of historySessions) {
      const id = s.direction === 'outgoing' ? s.recipientDeviceId : s.senderDeviceId;
      const name = s.direction === 'outgoing' ? s.recipientDeviceName : s.senderDeviceName;
      if (id && !map.has(id)) {
        map.set(id, name || id);
      }
    }
    return [
      { value: 'all', label: 'All Devices' },
      ...Array.from(map.entries()).map(([value, label]) => ({ value, label })),
    ];
  }, [historySessions]);

  const filteredSessions = useMemo(
    () =>
      filterHistorySessionsExtra(historySessions, {
        dateRange,
        deviceFilter,
        fileType,
      }),
    [historySessions, dateRange, deviceFilter, fileType]
  );

  const totalPages = Math.max(1, Math.ceil(filteredSessions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pagedSessions = filteredSessions.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const handleCopyInfo = async (session: TransferSession) => {
    const label = session.rootFolderName || session.files[0]?.name || 'Transfer';
    const text = `BeamDrop Transfer ${session.transferId} | ${label} | ${formatBytes(session.totalBytes)} | ${session.status}`;
    await tauriBridge.copyFilePath(text);
    showNotification('info', 'Copied Transfer Info', 'Transfer summary copied to clipboard.');
  };

  const handleRevealLocation = (session: TransferSession) => {
    const target = session.destinationDirectory || '~/Downloads/BeamDrop';
    tauriBridge.revealReceivedFile(target);
  };

  const handleOpenPrimaryFile = (session: TransferSession) => {
    const first = session.files[0];
    if (!first) return;
    const target =
      first.path ||
      (session.destinationDirectory ? `${session.destinationDirectory}/${first.name}` : first.name);
    tauriBridge.openReceivedFile(target);
  };

  const handleExportCsv = () => {
    const csv = exportHistoryToCsv(filteredSessions);
    downloadTextBlob(
      `beamdrop-history-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
    showNotification('success', 'History Exported (CSV)', `Exported ${filteredSessions.length} session(s).`);
  };

  const handleExportJson = () => {
    downloadTextBlob(
      `beamdrop-history-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(filteredSessions, null, 2),
      'application/json'
    );
    showNotification('success', 'History Exported (JSON)', `Exported ${filteredSessions.length} session(s).`);
  };

  const totalTransferredBytes =
    (statistics?.totalBytesSent || 0) + (statistics?.totalBytesReceived || 0);

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Persistent Transfer History"
        description="SQLite-backed audit log of sent & received files and folder hierarchies. Deleting logs never removes received files."
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={filteredSessions.length === 0}
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={handleExportCsv}
            >
              Export CSV
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={filteredSessions.length === 0}
              leftIcon={<Download className="w-3.5 h-3.5" />}
              onClick={handleExportJson}
            >
              Export JSON
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={historySessions.length === 0}
              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
              onClick={() => setConfirmClearOpen(true)}
            >
              Clear History
            </Button>
          </>
        }
      />

      {/* 5 Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60">
          <span className="text-[11px] text-neutral-500 block">Total Transfers</span>
          <span className="text-lg font-bold font-mono tabular-nums text-neutral-900 dark:text-white mt-1 block">
            {(statistics?.successfulTransfersCount || 0) + (statistics?.failedTransfersCount || 0)}
          </span>
        </div>

        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60">
          <span className="text-[11px] text-neutral-500 block">Data Transferred</span>
          <span className="text-lg font-bold font-mono tabular-nums text-neutral-900 dark:text-white mt-1 block">
            {formatBytes(totalTransferredBytes)}
          </span>
        </div>

        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60">
          <span className="text-[11px] text-neutral-500 block">Files Sent</span>
          <span className="text-lg font-bold font-mono tabular-nums text-cyan-600 dark:text-cyan-400 mt-1 block">
            {statistics?.totalFilesSent || 0}
          </span>
        </div>

        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60">
          <span className="text-[11px] text-neutral-500 block">Files Received</span>
          <span className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1 block">
            {statistics?.totalFilesReceived || 0}
          </span>
        </div>

        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 col-span-2 md:col-span-1">
          <span className="text-[11px] text-neutral-500 block">Success Rate</span>
          <span className="text-lg font-bold font-mono tabular-nums text-neutral-900 dark:text-white mt-1 block">
            {(statistics?.successRatePercentage ?? 100).toFixed(1)}%
          </span>
        </div>
      </div>

      {/* Search, Filters & Sort Bar */}
      <FilterPanel>
        <SearchInput
          value={searchQuery}
          onChange={(v) => {
            setSearchQuery(v);
            setPage(0);
          }}
          focusSignal={searchFocusCounter}
          shortcutHint={formatShortcutLabel('Mod+F')}
          placeholder="Search file, folder, device, or transfer ID..."
          ariaLabel="Search transfer history"
          className="max-w-md"
        />

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Direction Filter */}
          <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-950 rounded-lg border border-neutral-200/60 dark:border-neutral-800">
            {(['all', 'sent', 'received'] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => {
                  setDirection(dir);
                  setPage(0);
                }}
                className={`px-2.5 py-1 rounded-md font-medium capitalize transition-colors ${
                  direction === dir
                    ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {dir}
              </button>
            ))}
          </div>

          <Dropdown
            ariaLabel="Filter by date range"
            value={dateRange}
            onChange={(v) => {
              setDateRange(v as HistoryDateRange);
              setPage(0);
            }}
            options={[
              { value: 'all', label: 'All Dates' },
              { value: 'today', label: 'Last 24h' },
              { value: '7d', label: 'Last 7 Days' },
              { value: '30d', label: 'Last 30 Days' },
            ]}
          />

          <Dropdown
            ariaLabel="Filter by peer device"
            value={deviceFilter}
            onChange={(v) => {
              setDeviceFilter(v);
              setPage(0);
            }}
            options={peerOptions}
          />

          <Dropdown
            ariaLabel="Filter by file type"
            value={fileType}
            onChange={(v) => {
              setFileType(v as HistoryFileTypeFilter);
              setPage(0);
            }}
            options={[
              { value: 'all', label: 'All Types' },
              { value: 'folder', label: 'Folders' },
              { value: 'image', label: 'Images' },
              { value: 'video', label: 'Videos' },
              { value: 'audio', label: 'Audio' },
              { value: 'document', label: 'Documents' },
              { value: 'archive', label: 'Archives' },
              { value: 'other', label: 'Other' },
            ]}
          />

          <Dropdown
            ariaLabel="Filter by status"
            value={status}
            onChange={(v) => {
              setStatus(v as 'all' | 'completed' | 'failed' | 'cancelled');
              setPage(0);
            }}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'completed', label: 'Completed' },
              { value: 'failed', label: 'Failed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />

          <Dropdown
            ariaLabel="Sort history"
            value={sortBy}
            onChange={(v) =>
              setSortBy(
                v as 'newest' | 'oldest' | 'largest' | 'smallest' | 'success' | 'failed'
              )
            }
            options={[
              { value: 'newest', label: 'Newest First' },
              { value: 'oldest', label: 'Oldest First' },
              { value: 'largest', label: 'Largest Size' },
              { value: 'smallest', label: 'Smallest Size' },
              { value: 'success', label: 'Completed First' },
              { value: 'failed', label: 'Failed First' },
            ]}
          />
        </div>
      </FilterPanel>

      {/* History Table */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 dark:bg-neutral-950/60 border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 font-medium select-none">
              <tr>
                <th className="px-5 py-3">Item / Folder</th>
                <th className="px-4 py-3">Peer Device</th>
                <th className="px-4 py-3">Direction</th>
                <th className="px-4 py-3 text-right">Size</th>
                <th className="px-4 py-3 text-right">Duration</th>
                <th className="px-4 py-3 text-right">Avg Speed</th>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {pagedSessions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10">
                    <EmptyState
                      icon={<Clock className="w-5 h-5" />}
                      title="No matching transfer records"
                      description="Adjust your search query or filters, or send/receive files to record new sessions."
                    />
                  </td>
                </tr>
              ) : (
                pagedSessions.map((session) => {
                  const isOutgoing = session.direction === 'outgoing';
                  const title =
                    session.rootFolderName || session.files[0]?.name || 'Transfer Session';
                  const peerName = isOutgoing
                    ? session.recipientDeviceName
                    : session.senderDeviceName;

                  const durationMs = session.completedAt
                    ? Math.max(100, session.completedAt - session.startedAt)
                    : 0;
                  const durationLabel =
                    durationMs > 0
                      ? durationMs >= 60_000
                        ? `${Math.floor(durationMs / 60_000)}m ${Math.round((durationMs % 60_000) / 1000)}s`
                        : `${(durationMs / 1000).toFixed(1)}s`
                      : '—';

                  const avgSpeedBps =
                    durationMs > 0 && session.bytesTransferred > 0
                      ? Math.round((session.bytesTransferred / durationMs) * 1000)
                      : session.speedBytesPerSec;

                  return (
                    <tr
                      key={session.transferId}
                      className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40 transition-colors"
                    >
                      <td className="px-5 py-3.5 font-medium text-neutral-900 dark:text-white">
                        <div className="flex items-center gap-2.5">
                          {session.isFolder ? (
                            <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                          ) : (
                            <File className="w-4 h-4 text-neutral-400 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <span className="truncate max-w-[200px] block">{title}</span>
                            <span className="text-[10px] font-mono text-neutral-400">
                              {session.files.length} item(s) · {session.transferId.slice(0, 10)}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-neutral-700 dark:text-neutral-300">
                        <span className="font-medium block">{peerName}</span>
                        <span className="text-[11px] font-mono text-neutral-400">
                          {session.recipientIp}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300">
                          {isOutgoing ? (
                            <ArrowUpRight className="w-3.5 h-3.5 text-cyan-500" />
                          ) : (
                            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-500" />
                          )}
                          <span>{isOutgoing ? 'Sent' : 'Received'}</span>
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                        {formatBytes(session.totalBytes)}
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-neutral-600 dark:text-neutral-400">
                        {durationLabel}
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-neutral-600 dark:text-neutral-400">
                        {avgSpeedBps > 0 ? formatSpeed(avgSpeedBps) : '—'}
                      </td>

                      <td className="px-4 py-3.5 text-neutral-500">
                        {formatDateTime(session.startedAt)}
                      </td>

                      <td className="px-4 py-3.5">
                        {session.status === 'completed' && (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Completed
                          </span>
                        )}
                        {session.status === 'cancelled' && (
                          <span className="inline-flex items-center gap-1 text-neutral-400 font-medium">
                            <XCircle className="w-3.5 h-3.5" />
                            Cancelled
                          </span>
                        )}
                        {session.status === 'failed' && (
                          <span className="inline-flex items-center gap-1 text-rose-500 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Failed
                          </span>
                        )}
                        {!['completed', 'cancelled', 'failed'].includes(session.status) && (
                          <span className="inline-flex items-center gap-1 text-cyan-500 font-medium capitalize">
                            {session.status}
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedTransferDetails(session)}
                            className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                            title="View Details"
                            aria-label={`View details for ${title}`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {session.status === 'completed' && !session.isFolder && session.files[0] && (
                            <button
                              type="button"
                              onClick={() => handleOpenPrimaryFile(session)}
                              className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                              title="Open File"
                              aria-label={`Open file ${title}`}
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRevealLocation(session)}
                            className="p-1.5 rounded-md text-neutral-500 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                            title="Reveal Folder"
                            aria-label={`Reveal folder for ${title}`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>

                          {(session.status === 'failed' ||
                            session.status === 'cancelled' ||
                            isOutgoing) && (
                            <button
                              type="button"
                              onClick={() => retryTransfer(session.transferId)}
                              className="p-1.5 rounded-md text-neutral-500 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                              title="Retry / Re-send"
                              aria-label={`Retry ${title}`}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleCopyInfo(session)}
                            className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
                            title="Copy Transfer Info"
                            aria-label={`Copy info for ${title}`}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(session.transferId)}
                            className="p-1.5 rounded-md text-neutral-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            title="Delete History Record"
                            aria-label={`Delete history record for ${title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {filteredSessions.length > PAGE_SIZE && (
          <div className="px-5 py-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs text-neutral-500">
            <span className="font-mono tabular-nums">
              Showing {safePage * PAGE_SIZE + 1}–
              {Math.min((safePage + 1) * PAGE_SIZE, filteredSessions.length)} of{' '}
              {filteredSessions.length} records
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous page"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={safePage === 0}
                className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 font-mono tabular-nums">
                {safePage + 1} / {totalPages}
              </span>
              <button
                type="button"
                aria-label="Next page"
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={safePage >= totalPages - 1}
                className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 disabled:opacity-40"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Confirm Single Delete Modal */}
      <Modal
        isOpen={!!pendingDeleteId}
        onClose={() => setPendingDeleteId(null)}
        title="Delete History Record"
        description="Remove this session from your transfer database?"
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Safe removal: Your actual received files and folders on disk will remain untouched.
            </span>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPendingDeleteId(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (pendingDeleteId) {
                  await deleteHistoryEntry(pendingDeleteId);
                }
                setPendingDeleteId(null);
              }}
            >
              Delete Entry
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm Clear All Modal */}
      <Modal
        isOpen={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Clear All Transfer History"
        description="This removes all logged transfer metadata from SQLite."
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Non-destructive cleanup: Received files and folders in your Downloads directory will
              NOT be deleted.
            </span>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmClearOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                await clearAllHistory();
                setConfirmClearOpen(false);
              }}
            >
              Clear All Logs
            </Button>
          </div>
        </div>
      </Modal>

      <TransferDetailsModal />
    </div>
  );
};
