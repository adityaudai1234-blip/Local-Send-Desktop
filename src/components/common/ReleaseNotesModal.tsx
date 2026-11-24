import React from 'react';
import { AlertTriangle, CheckCircle2, FileText, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from '../ui';
import { RELEASE_NOTES, type VersionReleaseNote } from '../../data/releaseInfo';

interface ReleaseNotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDismissVersion?: (version: string) => Promise<void> | void;
  version?: string;
}

export const ReleaseNotesModal: React.FC<ReleaseNotesModalProps> = ({
  isOpen,
  onClose,
  onDismissVersion,
  version,
}) => {
  const note: VersionReleaseNote =
    (version ? RELEASE_NOTES.find((r) => r.version === version) : undefined) || RELEASE_NOTES[0];

  if (!note) return null;

  const handleDismiss = async () => {
    if (onDismissVersion) {
      await onDismissVersion(note.version);
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleDismiss}
      size="lg"
      title={`BeamDrop ${note.version} Release Notes`}
      description={`Released ${note.date} · ${note.channel.charAt(0).toUpperCase() + note.channel.slice(1)} Channel`}
    >
      <div className="space-y-4 text-xs max-h-[65vh] overflow-y-auto pr-1">
        <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">{note.summary}</p>

        {note.features.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
              New Features
            </h4>
            <ul className="space-y-1 text-neutral-600 dark:text-neutral-300 list-disc pl-5">
              {note.features.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {note.securityFixes.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              Security Hardening
            </h4>
            <ul className="space-y-1 text-neutral-600 dark:text-neutral-300 list-disc pl-5">
              {note.securityFixes.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {note.bugFixes.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5 text-amber-500" />
              Bug Fixes &amp; Reliability
            </h4>
            <ul className="space-y-1 text-neutral-600 dark:text-neutral-300 list-disc pl-5">
              {note.bugFixes.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {note.breakingChanges.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-rose-500" />
              Breaking Changes
            </h4>
            <ul className="space-y-1 text-neutral-600 dark:text-neutral-300 list-disc pl-5">
              {note.breakingChanges.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {note.knownIssues.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              Known Issues &amp; Notes
            </h4>
            <ul className="space-y-1 text-neutral-600 dark:text-neutral-300 list-disc pl-5">
              {note.knownIssues.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-end gap-2">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
            onClick={handleDismiss}
          >
            Dismiss
          </Button>
        </div>
      </div>
    </Modal>
  );
};
