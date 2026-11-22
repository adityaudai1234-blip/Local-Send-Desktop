import React, { useRef, useState } from 'react';
import { FileText, Folder, FolderPlus, Send, UploadCloud, X } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../ui';
import { DiscoveredDevice } from '../../types/device';
import { useTransferStore } from '../../stores/transferStore';
import { extractDroppedItems } from '../../utils/dropScanner';
import { formatBytes } from '../../utils/formatters';
import type { FolderMetadata, TransferPriority } from '../../types/transfer';

interface TargetDeviceSendModalProps {
  device: DiscoveredDevice | null;
  onClose: () => void;
  onTransferStarted?: () => void;
}

export const TargetDeviceSendModal: React.FC<TargetDeviceSendModalProps> = ({
  device,
  onClose,
  onTransferStarted,
}) => {
  const {
    selectedPriority,
    setSelectedPriority,
    addFiles,
    addScannedFolder,
    startTransferToDevices,
    isLoading,
  } = useTransferStore();

  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [queuedFolders, setQueuedFolders] = useState<FolderMetadata[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);

  if (!device) return null;

  const totalBytes =
    queuedFiles.reduce((a, f) => a + f.size, 0) +
    queuedFolders.reduce((a, f) => a + f.totalBytes, 0);

  const hasItems = queuedFiles.length > 0 || queuedFolders.length > 0;

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const extracted = await extractDroppedItems(e.dataTransfer);
    if (extracted.files.length > 0) setQueuedFiles((prev) => [...prev, ...extracted.files]);
    if (extracted.folders.length > 0) setQueuedFolders((prev) => [...prev, ...extracted.folders]);
  };

  const handleFolderPicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const arr = Array.from(e.target.files || []);
    if (arr.length === 0) return;
    const firstRel = (arr[0] as File & { webkitRelativePath?: string }).webkitRelativePath || arr[0].name;
    const rootName = firstRel.split('/')[0] || 'Folder';
    const dirs = new Set<string>();
    const entries = arr.map((file) => {
      const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || `${rootName}/${file.name}`;
      const parts = rel.split('/');
      for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join('/'));
      return {
        id: 'ff-' + Math.random().toString(36).substring(2, 9),
        name: file.name,
        relativePath: rel,
        fullPath: (file as File & { path?: string }).path || rel,
        size: file.size,
        mimeType: file.type || 'application/octet-stream',
        isDirectory: false,
        lastModified: file.lastModified || Date.now(),
      };
    });
    setQueuedFolders((prev) => [
      ...prev,
      {
        folderName: rootName,
        rootPath: `local://${rootName}`,
        totalFiles: entries.length,
        totalFolders: Math.max(1, dirs.size),
        totalBytes: arr.reduce((a, f) => a + f.size, 0),
        files: entries,
      },
    ]);
    e.target.value = '';
  };

  const handleConfirmSend = async () => {
    if (!hasItems) return;
    if (queuedFiles.length > 0) {
      await addFiles(queuedFiles);
    }
    for (const folder of queuedFolders) {
      await addScannedFolder(folder);
    }
    await startTransferToDevices([device]);
    setQueuedFiles([]);
    setQueuedFolders([]);
    onClose();
    onTransferStarted?.();
  };

  return (
    <Modal
      isOpen={!!device}
      onClose={onClose}
      size="lg"
      title={`Send to ${device.name}`}
      description={`Real local transfer to ${device.ipAddress}:${device.port}`}
    >
      <div className="space-y-4 text-xs">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
            isDragging
              ? 'border-cyan-500 bg-cyan-500/10'
              : 'border-neutral-300 dark:border-neutral-700 bg-neutral-50/60 dark:bg-neutral-900/30'
          }`}
        >
          <input
            ref={fileRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                setQueuedFiles((prev) => [...prev, ...Array.from(e.target.files!)]);
                e.target.value = '';
              }
            }}
          />
          <input
            ref={folderRef}
            type="file"
            multiple
            className="hidden"
            {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
            onChange={handleFolderPicked}
          />

          <UploadCloud className="w-7 h-7 text-cyan-500 mx-auto mb-2" />
          <p className="font-semibold text-neutral-900 dark:text-white">
            Drop files or folders here for {device.name}
          </p>
          <p className="text-neutral-500 mt-1">
            Or choose items using your system picker below.
          </p>
          <div className="flex items-center justify-center gap-2 mt-4">
            <Button variant="primary" size="sm" onClick={() => fileRef.current?.click()}>
              Choose Files
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<FolderPlus className="w-3.5 h-3.5 text-amber-500" />}
              onClick={() => folderRef.current?.click()}
            >
              Choose Folder
            </Button>
          </div>
        </div>

        {hasItems && (
          <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
            {queuedFolders.map((folder, idx) => (
              <div
                key={`${folder.folderName}-${idx}`}
                className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="font-medium text-neutral-900 dark:text-white truncate">
                    {folder.folderName}/ ({folder.totalFiles} files)
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-neutral-500 tabular-nums">
                    {formatBytes(folder.totalBytes)}
                  </span>
                  <button
                    type="button"
                    aria-label="Remove folder"
                    onClick={() => setQueuedFolders((p) => p.filter((_, i) => i !== idx))}
                    className="p-1 text-neutral-400 hover:text-rose-500"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {queuedFiles.map((file, idx) => (
              <div
                key={`${file.name}-${idx}`}
                className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-neutral-400 shrink-0" />
                  <span className="font-medium text-neutral-900 dark:text-white truncate">
                    {file.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-neutral-500 tabular-nums">
                    {formatBytes(file.size)}
                  </span>
                  <button
                    type="button"
                    aria-label="Remove file"
                    onClick={() => setQueuedFiles((p) => p.filter((_, i) => i !== idx))}
                    className="p-1 text-neutral-400 hover:text-rose-500"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <span className="text-neutral-500">Priority:</span>
            {(['low', 'normal', 'high'] as TransferPriority[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setSelectedPriority(p)}
                className={`px-2 py-1 rounded capitalize font-medium ${
                  selectedPriority === p
                    ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900'
                    : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono tabular-nums text-neutral-500">
              {hasItems ? formatBytes(totalBytes) : '0 B'}
            </span>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!hasItems}
              loading={isLoading}
              leftIcon={<Send className="w-3.5 h-3.5" />}
              onClick={handleConfirmSend}
            >
              Send Now
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
