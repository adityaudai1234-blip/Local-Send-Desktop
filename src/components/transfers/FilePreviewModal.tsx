import React, { useEffect, useState } from 'react';
import {
  ExternalLink,
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileText,
  FileVideo,
  HardDrive,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button, LoadingState } from '../ui';
import { tauriBridge } from '../../services/tauriBridge';
import type { FilePreviewMetadata } from '../../types/desktop';
import { formatBytes, formatDateTime } from '../../utils/formatters';

export interface PreviewTargetFile {
  name: string;
  path: string;
  size: number;
  mimeType: string;
}

interface FilePreviewModalProps {
  file: PreviewTargetFile | null;
  onClose: () => void;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({ file, onClose }) => {
  const [meta, setMeta] = useState<FilePreviewMetadata | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setMeta(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    tauriBridge
      .inspectFileInfo(file.path, {
        name: file.name,
        size: file.size,
        mimeType: file.mimeType,
      })
      .then((res) => {
        if (!cancelled) {
          setMeta(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [file]);

  if (!file) return null;

  const renderCategoryIcon = (cat?: FilePreviewMetadata['category']) => {
    switch (cat) {
      case 'image':
        return <FileImage className="w-5 h-5 text-emerald-500" />;
      case 'video':
        return <FileVideo className="w-5 h-5 text-indigo-500" />;
      case 'audio':
        return <FileAudio className="w-5 h-5 text-amber-500" />;
      case 'code':
      case 'text':
        return <FileCode2 className="w-5 h-5 text-cyan-500" />;
      case 'archive':
        return <FileArchive className="w-5 h-5 text-amber-600" />;
      default:
        return <FileText className="w-5 h-5 text-neutral-400" />;
    }
  };

  return (
    <Modal
      isOpen={!!file}
      onClose={onClose}
      size="lg"
      title={`File Preview: ${file.name}`}
      description="Safe metadata & bounded inspection without loading large files into memory."
    >
      <div className="space-y-4 text-xs">
        {loading && <LoadingState title="Inspecting file metadata..." rows={2} />}

        {error && (
          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300">
            <p className="font-semibold">Limited Preview</p>
            <p className="mt-0.5">{error}</p>
          </div>
        )}

        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-800/40 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center shrink-0">
              {renderCategoryIcon(meta?.category)}
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-neutral-900 dark:text-white truncate">
                {meta?.fileName || file.name}
              </h4>
              <p className="font-mono text-[11px] text-neutral-500 truncate mt-0.5">
                {meta?.mimeType || file.mimeType} · Category: {meta?.category || 'file'}
              </p>
            </div>
          </div>

          <div className="text-right font-mono tabular-nums shrink-0">
            <span className="text-sm font-semibold text-neutral-900 dark:text-white block">
              {formatBytes(meta?.size ?? file.size)}
            </span>
            {meta?.modifiedAtMs && (
              <span className="text-[10px] text-neutral-500">
                Modified {formatDateTime(meta.modifiedAtMs)}
              </span>
            )}
          </div>
        </div>

        <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 flex items-center gap-2 font-mono text-[11px] text-neutral-600 dark:text-neutral-300 break-all">
          <HardDrive className="w-4 h-4 text-neutral-400 shrink-0" />
          <span>{meta?.path || file.path}</span>
        </div>

        {meta?.textSnippet && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-neutral-500">
              <span>Safe Text Snippet (4 KB cap)</span>
              {meta.truncated && <span className="font-mono">Truncated for safety</span>}
            </div>
            <pre className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-950 text-neutral-100 font-mono text-[11px] max-h-60 overflow-auto whitespace-pre-wrap">
              {meta.textSnippet}
            </pre>
          </div>
        )}

        {meta && !meta.textSnippet && (
          <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/40 dark:bg-neutral-900/40 text-neutral-600 dark:text-neutral-300 space-y-1">
            <p className="font-medium text-neutral-900 dark:text-white">
              Native Viewer Recommended
            </p>
            <p>
              {meta.category === 'image' || meta.category === 'video' || meta.category === 'audio' || meta.category === 'document'
                ? 'To keep memory usage minimal during multi-GB transfers, open this file directly in your operating system default application.'
                : 'Binary archives and executables are never executed or loaded into memory inside BeamDrop.'}
            </p>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
          <Button
            variant="outline"
            leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
            onClick={() => tauriBridge.openReceivedFile(meta?.path || file.path)}
          >
            Open in System App
          </Button>
          <Button variant="primary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};
