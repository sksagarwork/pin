/**
 * IndexedDB storage helper for high-performance image persistence.
 * This is necessary since Chrome Storage Sync has a 100KB limit.
 */

const DB_NAME = 'PinterestSchedulerDB';
const DB_VERSION = 1;
const STORE_NAME = 'images';

export function initDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = (event) => {
      resolve((event.target as IDBOpenDBRequest).result);
    };

    request.onerror = (event) => {
      console.error('IndexedDB opening error:', request.error);
      reject(request.error);
    };
  });
}

export async function saveImageFile(id: string, dataUrl: string): Promise<void> {
  const db = await initDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put({ id, dataUrl, updatedAt: Date.now() });

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      console.error('Failed to save image in IndexedDB:', request.error);
      reject(request.error);
    };
  });
}

export async function getImageFile(id: string): Promise<string | null> {
  const db = await initDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);

    request.onsuccess = () => {
      if (request.result) {
        resolve(request.result.dataUrl);
      } else {
        resolve(null);
      }
    };

    request.onerror = () => {
      console.error('Failed to get image from IndexedDB:', request.error);
      reject(request.error);
    };
  });
}

export async function deleteImageFile(id: string): Promise<void> {
  const db = await initDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      console.error('Failed to delete image from IndexedDB:', request.error);
      reject(request.error);
    };
  });
}

export async function clearAllImageFiles(): Promise<void> {
  const db = await initDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.clear();

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      console.error('Failed to clear images in IndexedDB:', request.error);
      reject(request.error);
    };
  });
}
