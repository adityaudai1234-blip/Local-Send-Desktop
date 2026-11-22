import type { FolderFileEntry, FolderMetadata } from '../types/transfer';

type WebkitEntry = {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  fullPath: string;
  file?: (cb: (f: File) => void, err?: (e: unknown) => void) => void;
  createReader?: () => {
    readEntries: (cb: (entries: WebkitEntry[]) => void, err?: (e: unknown) => void) => void;
  };
};

async function readDirectoryEntry(
  dirEntry: WebkitEntry,
  parentPrefix: string
): Promise<{ entries: FolderFileEntry[]; dirCount: number; totalBytes: number }> {
  const entries: FolderFileEntry[] = [];
  let dirCount = 1;
  let totalBytes = 0;

  const reader = dirEntry.createReader?.();
  if (!reader) return { entries, dirCount, totalBytes };

  const readBatch = (): Promise<WebkitEntry[]> =>
    new Promise((resolve) => {
      reader.readEntries(
        (batch) => resolve(batch),
        () => resolve([])
      );
    });

  const allChildren: WebkitEntry[] = [];
  while (true) {
    const batch = await readBatch();
    if (!batch || batch.length === 0) break;
    allChildren.push(...batch);
  }

  const currentRel = parentPrefix ? `${parentPrefix}/${dirEntry.name}` : dirEntry.name;

  if (allChildren.length === 0 && parentPrefix) {
    entries.push({
      id: 'ff-' + Math.random().toString(36).substring(2, 9),
      name: dirEntry.name,
      relativePath: currentRel,
      fullPath: dirEntry.fullPath,
      size: 0,
      mimeType: 'application/x-directory',
      isDirectory: true,
      lastModified: Date.now(),
    });
    return { entries, dirCount, totalBytes };
  }

  for (const child of allChildren) {
    if (child.isDirectory) {
      const sub = await readDirectoryEntry(child, currentRel);
      entries.push(...sub.entries);
      dirCount += sub.dirCount;
      totalBytes += sub.totalBytes;
    } else if (child.isFile && child.file) {
      const fileObj = await new Promise<File | null>((resolve) => {
        child.file?.(
          (f) => resolve(f),
          () => resolve(null)
        );
      });
      if (fileObj) {
        totalBytes += fileObj.size;
        entries.push({
          id: 'ff-' + Math.random().toString(36).substring(2, 9),
          name: fileObj.name,
          relativePath: `${currentRel}/${fileObj.name}`,
          fullPath: (fileObj as File & { path?: string }).path || `${currentRel}/${fileObj.name}`,
          size: fileObj.size,
          mimeType: fileObj.type || 'application/octet-stream',
          isDirectory: false,
          lastModified: fileObj.lastModified || Date.now(),
        });
      }
    }
  }

  return { entries, dirCount, totalBytes };
}

export async function extractDroppedItems(
  dataTransfer: DataTransfer
): Promise<{ files: File[]; folders: FolderMetadata[] }> {
  const files: File[] = [];
  const folders: FolderMetadata[] = [];

  const items = dataTransfer.items;
  if (items && items.length > 0) {
    for (let i = 0; i < items.length; i++) {
      const item = items[i] as DataTransferItem & { webkitGetAsEntry?: () => WebkitEntry | null };
      const entry = item.webkitGetAsEntry?.();
      if (entry && entry.isDirectory) {
        const scanned = await readDirectoryEntry(entry, '');
        folders.push({
          folderName: entry.name,
          rootPath: `drop://${entry.name}`,
          totalFiles: scanned.entries.filter((f) => !f.isDirectory).length,
          totalFolders: scanned.dirCount,
          totalBytes: scanned.totalBytes,
          files: scanned.entries,
        });
      } else {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    return { files, folders };
  }

  if (dataTransfer.files && dataTransfer.files.length > 0) {
    files.push(...Array.from(dataTransfer.files));
  }
  return { files, folders };
}
