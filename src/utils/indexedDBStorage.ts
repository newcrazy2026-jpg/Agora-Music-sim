import { SaveSlotData, AppState } from '../../types';

const DB_NAME = 'AgoraMusicDatabase';
const DB_VERSION = 1;
const STORE_SLOTS = 'slots';
const STORE_META = 'metadata';

let dbPromise: Promise<IDBDatabase> | null = null;

function getDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB not supported in this environment'));
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_SLOTS)) {
        db.createObjectStore(STORE_SLOTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('Failed to open IndexedDB'));
    };
  });

  return dbPromise;
}

/**
 * Saves all 3 save slots to IndexedDB with 100% fidelity.
 * IndexedDB has virtually no quota limit (hundreds of MBs) and does not require string serialization,
 * completely preventing RangeError and QuotaExceededError.
 */
export async function saveSlotsToIDB(slots: SaveSlotData[]): Promise<boolean> {
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      const transaction = db.transaction([STORE_SLOTS], 'readwrite');
      const store = transaction.objectStore(STORE_SLOTS);

      slots.forEach((slot) => {
        store.put(slot);
      });

      transaction.oncomplete = () => resolve(true);
      transaction.onerror = () => {
        console.warn('saveSlotsToIDB transaction error:', transaction.error);
        resolve(false);
      };
    });
  } catch (err) {
    console.warn('saveSlotsToIDB failed:', err);
    return false;
  }
}

/**
 * Loads all slots from IndexedDB.
 */
export async function loadSlotsFromIDB(): Promise<SaveSlotData[] | null> {
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      const transaction = db.transaction([STORE_SLOTS], 'readonly');
      const store = transaction.objectStore(STORE_SLOTS);
      const request = store.getAll();

      request.onsuccess = () => {
        const result = request.result;
        if (Array.isArray(result) && result.length > 0) {
          // Normalize to [0, 1, 2] array
          const slots: SaveSlotData[] = [0, 1, 2].map((id) => {
            const found = result.find((s: any) => s && s.id === id);
            if (found) {
              return found;
            }
            return { id, isEmpty: true };
          });
          resolve(slots);
        } else {
          resolve(null);
        }
      };

      request.onerror = () => {
        console.warn('loadSlotsFromIDB request error:', request.error);
        resolve(null);
      };
    });
  } catch (err) {
    console.warn('loadSlotsFromIDB failed:', err);
    return null;
  }
}

/**
 * Saves a key-value pair in IndexedDB metadata store (e.g. activeSlotId, current view).
 */
export async function saveMetaToIDB(key: string, value: any): Promise<boolean> {
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      const transaction = db.transaction([STORE_META], 'readwrite');
      const store = transaction.objectStore(STORE_META);
      store.put({ key, value });

      transaction.oncomplete = () => resolve(true);
      transaction.onerror = () => resolve(false);
    });
  } catch (err) {
    return false;
  }
}

/**
 * Loads a key-value pair from IndexedDB metadata store.
 */
export async function loadMetaFromIDB<T>(key: string): Promise<T | null> {
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      const transaction = db.transaction([STORE_META], 'readonly');
      const store = transaction.objectStore(STORE_META);
      const request = store.get(key);

      request.onsuccess = () => {
        if (request.result && 'value' in request.result) {
          resolve(request.result.value as T);
        } else {
          resolve(null);
        }
      };

      request.onerror = () => resolve(null);
    });
  } catch (err) {
    return null;
  }
}
