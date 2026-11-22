import React from 'react';
import {
  AlertCircle,
  Bell,
  CheckCheck,
  CheckCircle2,
  FolderOpen,
  Info,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useAppStore } from '../../stores/appStore';
import { useTransferStore } from '../../stores/transferStore';
import { tauriBridge } from '../../services/tauriBridge';
import { formatRelativeTime } from '../../utils/formatters';
import { Button, EmptyState, IconButton } from '../ui';

interface NotificationCenterDrawerProps {
  onNavigateTab: (tab: string) => void;
}

export const NotificationCenterDrawer: React.FC<NotificationCenterDrawerProps> = ({
  onNavigateTab,
}) => {
  const {
    notifications,
    isNotificationsDrawerOpen,
    setNotificationsDrawerOpen,
    markAllNotificationsRead,
    markNotificationRead,
    dismissNotification,
    clearNotifications,
  } = useAppStore();

  const {
    activeIncomingProposal,
    acceptIncomingTransfer,
    rejectIncomingTransfer,
    retryTransfer,
    openTransferDetailsById,
  } = useTransferStore();

  if (!isNotificationsDrawerOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs animate-in fade-in duration-150"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setNotificationsDrawerOpen(false);
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Notification Center"
        className="w-full max-w-md h-full bg-white dark:bg-neutral-900 border-l border-neutral-200 dark:border-neutral-800 shadow-2xl flex flex-col"
      >
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                Notifications
              </h3>
              <p className="text-[11px] text-neutral-500 font-mono tabular-nums">
                {unreadCount} unread · {notifications.length} total
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={markAllNotificationsRead}
                leftIcon={<CheckCheck className="w-3.5 h-3.5" />}
              >
                Read all
              </Button>
            )}
            {notifications.length > 0 && (
              <IconButton label="Clear all notifications" size="sm" onClick={clearNotifications}>
                <Trash2 className="w-3.5 h-3.5" />
              </IconButton>
            )}
            <IconButton
              label="Close notification center"
              size="sm"
              onClick={() => setNotificationsDrawerOpen(false)}
            >
              <X className="w-4 h-4" />
            </IconButton>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {notifications.length === 0 ? (
            <EmptyState
              icon={<Bell className="w-5 h-5" />}
              title="All caught up"
              description="Transfer completions, incoming transfer prompts, device connections, and security alerts appear here."
            />
          ) : (
            notifications.map((item) => {
              const matchesIncoming =
                item.category === 'incoming_transfer' &&
                activeIncomingProposal &&
                (!item.transferId || item.transferId === activeIncomingProposal.transferId);

              return (
                <div
                  key={item.id}
                  onClick={() => markNotificationRead(item.id)}
                  className={`p-3.5 rounded-xl border transition-colors text-xs space-y-2 ${
                    item.read
                      ? 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40'
                      : 'border-cyan-500/35 bg-cyan-500/5 dark:bg-cyan-950/15'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {item.level === 'success' && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      )}
                      {item.level === 'error' && (
                        <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                      )}
                      {item.level === 'warning' && (
                        <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      )}
                      {item.level === 'info' && (
                        <Info className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-neutral-900 dark:text-white truncate">
                            {item.title}
                          </h4>
                          {!item.read && (
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 shrink-0" />
                          )}
                        </div>
                        <p className="text-neutral-600 dark:text-neutral-300 mt-0.5 leading-relaxed">
                          {item.body}
                        </p>
                        <span className="text-[10px] font-mono text-neutral-400 mt-1 block">
                          {formatRelativeTime(item.timestamp)}
                        </span>
                      </div>
                    </div>

                    <IconButton
                      label="Dismiss notification"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        dismissNotification(item.id);
                      }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </IconButton>
                  </div>

                  {/* Contextual Quick Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {matchesIncoming && activeIncomingProposal && (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={(e) => {
                            e.stopPropagation();
                            acceptIncomingTransfer(activeIncomingProposal.transferId);
                            setNotificationsDrawerOpen(false);
                          }}
                        >
                          Accept Transfer
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            rejectIncomingTransfer(activeIncomingProposal.transferId);
                          }}
                        >
                          Decline
                        </Button>
                      </>
                    )}

                    {item.category === 'transfer_completed' && (
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<FolderOpen className="w-3 h-3" />}
                        onClick={(e) => {
                          e.stopPropagation();
                          tauriBridge.revealReceivedFile(
                            item.destinationDirectory || '~/Downloads/BeamDrop'
                          );
                        }}
                      >
                        Reveal Folder
                      </Button>
                    )}

                    {item.category === 'transfer_failed' && item.transferId && (
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<RotateCcw className="w-3 h-3" />}
                        onClick={(e) => {
                          e.stopPropagation();
                          retryTransfer(item.transferId!);
                          setNotificationsDrawerOpen(false);
                        }}
                      >
                        Retry Transfer
                      </Button>
                    )}

                    {item.transferId && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          openTransferDetailsById(item.transferId!);
                          onNavigateTab('transfers');
                          setNotificationsDrawerOpen(false);
                        }}
                      >
                        Inspect Transfer
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
};
