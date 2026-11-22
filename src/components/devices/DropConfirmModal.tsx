import React from 'react';
import { FileText, Folder, Send, ShieldCheck } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../ui';
import { DiscoveredDevice } from '../../types/device';
import { FolderMetadata } from '../../types/transfer';
import { formatBytes } from '../../utils/formatters';

export interface DropPayloadPreview {
  device: DiscoveredDevice;
  files: File[];
  folders: FolderMetadata[];
}

interface DropConfirmModalProps {
  payload: DropPayloadPreview | null;
  isSending?: boolean;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

export const DropConfirmModal: React.FC<DropConfirmModalProps> = ({
  payload,
  isSending = false,
  onConfirm,
  onCancel,
}) => {
  if (!payload) return null;

  const filesBytes = payload.files.reduce((acc, f) => acc + f.size, 0);
  const folderBytes = payload.folders.reduce((acc, f) => acc + f.totalBytes, 0);
  const folderFiles = payload.folders.reduce((acc, f) => acc + f.totalFiles, 0);
  const totalBytes = filesBytes + folderBytes;

  return (
    <Modal
      isOpen={!!payload}
      onClose={onCancel}
      size="md"
      title={`Send to ${payload.device.name}?`}
      description={`Confirm direct local transfer to ${payload.device.ipAddress}:${payload.device.port}`}
    >
      <div className="space-y-4 text-xs">
        <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 flex items-center justify-between">
          <div>
            <span className="font-semibold text-neutral-900 dark:text-white block">
              {payload.files.length} file(s){payload.folders.length > 0 ? `, ${payload.folders.length} folder(s) (${folderFiles} items)` : ''}
            </span>
            <span className="text-neutral-500">Total payload verified before queuing</span>
          </div>
          <span className="font-mono font-bold text-sm text-neutral-900 dark:text-white tabular-nums">
            {formatBytes(totalBytes)}
          </span>
        </div>

        <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
          {payload.folders.map((folder) => (
            <div
              key={folder.rootPath}
              className="p-2.5 rounded-lg border border-neutral-200/70 dark:border-neutral-800 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="font-medium text-neutral-900 dark:text-white truncate">
                  {folder.folderName}/ ({folder.totalFiles} files)
                </span>
              </div>
              <span className="font-mono text-neutral-500 shrink-0 tabular-nums">
                {formatBytes(folder.totalBytes)}
              </span>
            </div>
          ))}
          {payload.files.map((f, idx) => (
            <div
              key={`${f.name}-${idx}`}
              className="p-2.5 rounded-lg border border-neutral-200/70 dark:border-neutral-800 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-neutral-400 shrink-0" />
                <span className="font-medium text-neutral-900 dark:text-white truncate">
                  {f.name}
                </span>
              </div>
              <span className="font-mono text-neutral-500 shrink-0 tabular-nums">
                {formatBytes(f.size)}
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 p-2.5 rounded-lg">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Encrypted transfer with SHA-256 verification and explicit confirmation.</span>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
          <Button variant="ghost" onClick={onCancel} disabled={isSending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={isSending}
            leftIcon={<Send className="w-3.5 h-3.5" />}
            onClick={onConfirm}
          >
            Send Now
          </Button>
        </div>
      </div>
    </Modal>
  );
};
