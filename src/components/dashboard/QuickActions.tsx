import React from 'react';
import {
  ArrowLeftRight,
  Camera,
  FolderPlus,
  Plus,
  UploadCloud,
} from 'lucide-react';

interface QuickActionsProps {
  onSelectFiles: () => void;
  onSelectFolder: () => void;
  onConnectDevice: () => void;
  onScanQr: () => void;
  onOpenTransfers: () => void;
}

export const QuickActions: React.FC<QuickActionsProps> = ({
  onSelectFiles,
  onSelectFolder,
  onConnectDevice,
  onScanQr,
  onOpenTransfers,
}) => {
  const actions = [
    {
      label: 'Send Files',
      subtext: 'Pick files to share',
      icon: UploadCloud,
      iconColor: 'text-cyan-500',
      onClick: onSelectFiles,
    },
    {
      label: 'Send Folder',
      subtext: 'Stream directory tree',
      icon: FolderPlus,
      iconColor: 'text-amber-500',
      onClick: onSelectFolder,
    },
    {
      label: 'Connect Device',
      subtext: 'Add peer by IP',
      icon: Plus,
      iconColor: 'text-emerald-500',
      onClick: onConnectDevice,
    },
    {
      label: 'Scan QR Code',
      subtext: 'Pair mobile or desktop',
      icon: Camera,
      iconColor: 'text-indigo-500',
      onClick: onScanQr,
    },
    {
      label: 'Open Transfers',
      subtext: 'Queue & speeds',
      icon: ArrowLeftRight,
      iconColor: 'text-neutral-600 dark:text-neutral-300',
      onClick: onOpenTransfers,
    },
  ];

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
        Quick Actions
      </h3>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.label}
              type="button"
              onClick={action.onClick}
              className="flex items-center gap-3 p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 hover:border-neutral-300 dark:hover:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors text-left"
            >
              <div className="w-9 h-9 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center shrink-0">
                <Icon className={`w-4 h-4 ${action.iconColor}`} />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs font-semibold text-neutral-900 dark:text-white leading-tight truncate">
                  {action.label}
                </h4>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                  {action.subtext}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
