import { useEffect } from 'react';

interface KeyboardShortcutsHandlers {
  onSelectFiles: () => void;
  onSelectFolder: () => void;
  onNavigateTab: (tab: string) => void;
  onFocusSearch: () => void;
  onCloseTopOverlay: () => void;
  onRequestQuitOrMinimize: () => void;
  onToggleHelp: () => void;
}

export function useKeyboardShortcuts(handlers: KeyboardShortcutsHandlers) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (e.key === 'Escape') {
        handlers.onCloseTopOverlay();
        return;
      }

      if (!mod && e.key === '?' && !isEditable) {
        e.preventDefault();
        handlers.onToggleHelp();
        return;
      }

      if (!mod) return;

      if (key === 'o' && e.shiftKey) {
        e.preventDefault();
        handlers.onSelectFolder();
        return;
      }

      if (key === 'o' && !e.shiftKey) {
        e.preventDefault();
        handlers.onSelectFiles();
        return;
      }

      if (key === 'd' && !e.shiftKey) {
        e.preventDefault();
        handlers.onNavigateTab('devices');
        return;
      }

      if (key === 't' && !e.shiftKey) {
        e.preventDefault();
        handlers.onNavigateTab('transfers');
        return;
      }

      if (key === 'h' && !e.shiftKey) {
        e.preventDefault();
        handlers.onNavigateTab('history');
        return;
      }

      if (key === ',') {
        e.preventDefault();
        handlers.onNavigateTab('settings');
        return;
      }

      if (key === 'f' && !e.shiftKey) {
        e.preventDefault();
        handlers.onFocusSearch();
        return;
      }

      if (key === 'q' && !e.shiftKey) {
        e.preventDefault();
        handlers.onRequestQuitOrMinimize();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlers]);
}
