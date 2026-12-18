import { openDB, type DBSchema } from 'idb';

/** A saved scan. Only text is kept: photos are never stored. */
export interface SavedScan {
  id: string;
  createdAt: number;
  source: 'label' | 'barcode';
  title: string;
  text: string;
}

interface Schema extends DBSchema {
  scans: { key: string; value: SavedScan; indexes: { 'by-date': number } };
}

const MAX_SCANS = 100;
const db = () =>
  openDB<Schema>('ingrii', 1, {
    upgrade(d) {
      d.createObjectStore('scans', { keyPath: 'id' }).createIndex('by-date', 'createdAt');
    },
  });

export async function listScans(): Promise<SavedScan[]> {
  return (await (await db()).getAllFromIndex('scans', 'by-date')).reverse();
}

export async function saveScan(scan: SavedScan): Promise<void> {
  const d = await db();
  await d.put('scans', scan);
  const all = await d.getAllKeysFromIndex('scans', 'by-date');
  for (const id of all.slice(0, Math.max(0, all.length - MAX_SCANS))) await d.delete('scans', id);
}

export async function deleteScan(id: string): Promise<void> {
  await (await db()).delete('scans', id);
}

export async function clearScans(): Promise<void> {
  await (await db()).clear('scans');
}
