import React from 'react';
import { AlertTriangle, ArrowLeftRight, CheckCircle, Clock, HardDrive } from 'lucide-react';
import { useTransferStore } from '../../stores/transferStore';
import { formatBytes } from '../../utils/formatters';

export const TransferOverview: React.FC = () => {
  const { transfers, overviewStats } = useTransferStore();

  const activeNow = transfers.filter((t) =>
    ['transferring', 'preparing', 'connecting', 'verifying'].includes(t.status)
  ).length;
  const queuedNow = transfers.filter((t) =>
    ['queued', 'paused', 'waiting_for_approval'].includes(t.status)
  ).length;
  const failedNow = transfers.filter((t) => t.status === 'failed' || t.status === 'cancelled').length;

  const metrics = [
    {
      label: 'Active',
      value: activeNow.toString(),
      icon: ArrowLeftRight,
      subtext: 'Streaming now',
      badgeColor: 'text-cyan-500',
    },
    {
      label: 'Queued / Paused',
      value: queuedNow.toString(),
      icon: Clock,
      subtext: 'Scheduled in queue',
      badgeColor: 'text-amber-500',
    },
    {
      label: 'Completed',
      value: overviewStats.completedCount.toString(),
      icon: CheckCircle,
      subtext: 'SHA-256 verified',
      badgeColor: 'text-emerald-500',
    },
    {
      label: 'Failed / Cancelled',
      value: failedNow.toString(),
      icon: AlertTriangle,
      subtext: 'Recoverable logs',
      badgeColor: 'text-rose-500',
    },
    {
      label: 'Total Volume',
      value: formatBytes(overviewStats.totalBytesTransferred),
      icon: HardDrive,
      subtext: 'Local network total',
      badgeColor: 'text-indigo-500',
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
          Transfer Overview
        </h3>
        <span className="text-[11px] text-neutral-400 font-mono">
          Live engine metrics
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div
              key={metric.label}
              className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  {metric.label}
                </span>
                <Icon className={`w-4 h-4 ${metric.badgeColor}`} />
              </div>

              <div className="text-xl font-bold font-mono tabular-nums text-neutral-900 dark:text-white tracking-tight">
                {metric.value}
              </div>

              <div className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1 truncate">
                {metric.subtext}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
