import React from 'react';
import { Keyboard } from 'lucide-react';
import { Modal } from './Modal';
import { formatShortcutLabel } from '../../utils/desktopHelpers';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    group: 'Navigation',
    items: [
      { keys: 'Mod+D', description: 'Open Nearby Devices' },
      { keys: 'Mod+T', description: 'Open Transfers & Queue' },
      { keys: 'Mod+H', description: 'Open Transfer History' },
      { keys: 'Mod+,', description: 'Open Settings' },
      { keys: 'Mod+F', description: 'Focus search input on current page' },
    ],
  },
  {
    group: 'Transfers & Files',
    items: [
      { keys: 'Mod+O', description: 'Select files to send' },
      { keys: 'Mod+Shift+O', description: 'Select folder to send' },
    ],
  },
  {
    group: 'Dialogs & Application',
    items: [
      { keys: 'Escape', description: 'Close active modal or drawer' },
      { keys: '?', description: 'Show or hide keyboard shortcuts' },
      { keys: 'Mod+Q', description: 'Minimize to tray or safe quit prompt' },
    ],
  },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title="Keyboard Shortcuts"
      description="Platform-native keyboard navigation across BeamDrop."
    >
      <div className="space-y-5 text-xs">
        {SHORTCUT_GROUPS.map((group) => (
          <div key={group.group} className="space-y-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5 text-cyan-500" />
              <span>{group.group}</span>
            </h4>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40">
              {group.items.map((item) => (
                <div
                  key={item.keys}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-4"
                >
                  <span className="text-neutral-700 dark:text-neutral-300">
                    {item.description}
                  </span>
                  <kbd className="px-2 py-0.5 rounded-md bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 font-mono text-[11px] text-neutral-800 dark:text-neutral-200 shrink-0">
                    {formatShortcutLabel(item.keys)}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
};
