/**
 * IndexedDB storage utility for PRAXIS Photo Vault image blobs/data URLs.
 * Keeps large image payloads out of localStorage while maintaining account-scoped isolation.
 */

const DB_NAME = 'praxis_photo_vault_db';
const DB_VERSION = 1;
const STORE_NAME = 'photos';

interface StoredPhotoRecord {
  key: string; // `${scopeId}:${photoId}`
  scopeId: string;
  photoId: string;
  imageDataUrl: string;
  updatedAt: string;
}

function makeScopedKey(scopeId: string, photoId: string): string {
  const safeScope = scopeId || 'guest';
  return `${safeScope}:${photoId}`;
}

function openPhotoDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof window.indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          store.createIndex('scopeId', 'scopeId', { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function savePhotoImage(
  scopeId: string,
  photoId: string,
  imageDataUrl: string
): Promise<boolean> {
  if (!imageDataUrl) return false;
  const db = await openPhotoDatabase();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record: StoredPhotoRecord = {
        key: makeScopedKey(scopeId, photoId),
        scopeId: scopeId || 'guest',
        photoId,
        imageDataUrl,
        updatedAt: new Date().toISOString(),
      };
      store.put(record);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function getPhotoImage(
  scopeId: string,
  photoId: string
): Promise<string | null> {
  const db = await openPhotoDatabase();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(makeScopedKey(scopeId, photoId));
      req.onsuccess = () => {
        const result = req.result as StoredPhotoRecord | undefined;
        db.close();
        resolve(result?.imageDataUrl || null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function loadAllPhotoImagesForScope(
  scopeId: string
): Promise<Record<string, string>> {
  const db = await openPhotoDatabase();
  if (!db) return {};

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const index = store.index('scopeId');
      const req = index.getAll(IDBKeyRange.only(scopeId || 'guest'));
      req.onsuccess = () => {
        const rows = (req.result || []) as StoredPhotoRecord[];
        const map: Record<string, string> = {};
        for (const row of rows) {
          if (row.photoId && row.imageDataUrl) {
            map[row.photoId] = row.imageDataUrl;
          }
        }
        db.close();
        resolve(map);
      };
      req.onerror = () => {
        db.close();
        resolve({});
      };
    } catch {
      db.close();
      resolve({});
    }
  });
}

export async function deletePhotoImage(scopeId: string, photoId: string): Promise<void> {
  const db = await openPhotoDatabase();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(makeScopedKey(scopeId, photoId));
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function purgePhotoImagesForScope(scopeId: string): Promise<void> {
  const db = await openPhotoDatabase();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const index = store.index('scopeId');
      const req = index.getAllKeys(IDBKeyRange.only(scopeId || 'guest'));
      req.onsuccess = () => {
        const keys = req.result || [];
        for (const k of keys) {
          store.delete(k);
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
