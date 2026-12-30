/**
 * IndexedDB Offline SOS Queue + SMS Fallback Deep Link Helper
 */

export interface QueuedSOS {
  id?: number;
  trigger_type: string;
  latitude: number;
  longitude: number;
  g_force: number;
  gyro_magnitude: number;
  audio_distress_detected: boolean;
  distress_transcript: string;
  created_at: string;
}

const DB_NAME = 'safeguard_offline_db';
const STORE_NAME = 'sos_queue';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueOfflineSOS(item: QueuedSOS): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).add(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getQueuedSOS(): Promise<QueuedSOS[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function removeQueuedSOS(id: number): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function buildSmsFallbackUri(
  phone: string,
  userName: string,
  lat: number,
  lon: number
): string {
  const body = encodeURIComponent(
    `SOS EMERGENCY! ${userName} needs immediate help. GPS: ${lat.toFixed(5)}, ${lon.toFixed(
      5
    )} https://maps.google.com/?q=${lat.toFixed(5)},${lon.toFixed(5)}`
  );
  return `sms:${phone}?body=${body}`;
}
