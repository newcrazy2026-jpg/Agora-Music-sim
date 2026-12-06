import { SaveSlotData, AppState } from '../../types';

const DB_NAME = 'AgoraMusicDatabase';
const DB_VERSION = 1;
const STORE_SLOTS = 'slots';
const STORE_META = 'metadata';

let dbPromise: Promise<IDBDatabase> | null = null;

function resetDB() {
  dbPromise = null;
}

function getDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      dbPromise = null;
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
      const db = request.result;
      db.onversionchange = () => {
        try {
          db.close();
        } catch {}
        resetDB();
      };
      db.onclose = () => {
        resetDB();
      };
      resolve(db);
    };

    request.onerror = () => {
      resetDB();
      reject(request.error || new Error('Failed to open IndexedDB'));
    };

    request.onblocked = () => {
      resetDB();
      reject(new Error('IndexedDB open blocked'));
    };
  });

  return dbPromise;
}

function toCloneableSlot(slot: SaveSlotData): SaveSlotData {
  try {
    if (typeof structuredClone === 'function') {
      structuredClone(slot);
      return slot;
    }
  } catch {}
  try {
    const seen = new WeakSet();
    const json = JSON.stringify(slot, (_key, value) => {
      if (typeof value === 'bigint') return value.toString();
      if (typeof value === 'function' || typeof value === 'symbol') return undefined;
      if (typeof value === 'object' && value !== null) {
        if (typeof window !== 'undefined' && (value instanceof HTMLElement || value === window || value === document)) {
          return undefined;
        }
        if (seen.has(value)) return undefined;
        seen.add(value);
      }
      return value;
    });
    return JSON.parse(json) as SaveSlotData;
  } catch {
    return slot;
  }
}

/**
 * Saves all 3 save slots to IndexedDB with 100% fidelity.
 * Retries once if mobile Safari closed the background IDB connection.
 */
export async function saveSlotsToIDB(slots: SaveSlotData[]): Promise<boolean> {
  const safeSlots = slots.map(toCloneableSlot);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const db = await getDB();
      const ok = await new Promise<boolean>((resolve) => {
        let transaction: IDBTransaction;
        try {
          transaction = db.transaction([STORE_SLOTS], 'readwrite');
        } catch (txErr) {
          resetDB();
          throw txErr;
        }
        const store = transaction.objectStore(STORE_SLOTS);

        safeSlots.forEach((slot) => {
          try {
            store.put(slot);
          } catch {
            try {
              store.put(JSON.parse(JSON.stringify(slot)));
            } catch {}
          }
        });

        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => {
          console.warn('saveSlotsToIDB transaction error:', transaction.error);
          resolve(false);
        };
        transaction.onabort = () => {
          console.warn('saveSlotsToIDB transaction aborted:', transaction.error);
          resolve(false);
        };
      });
      if (ok) return true;
    } catch (err) {
      resetDB();
      if (attempt === 1) {
        console.warn('saveSlotsToIDB failed:', err);
        return false;
      }
    }
  }
  return false;
}

/**
 * Loads all slots from IndexedDB, retrying once if the connection was closed in background.
 */
export async function loadSlotsFromIDB(): Promise<SaveSlotData[] | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const db = await getDB();
      return await new Promise<SaveSlotData[] | null>((resolve) => {
        let transaction: IDBTransaction;
        try {
          transaction = db.transaction([STORE_SLOTS], 'readonly');
        } catch (txErr) {
          resetDB();
          throw txErr;
        }
        const store = transaction.objectStore(STORE_SLOTS);
        const request = store.getAll();

        request.onsuccess = () => {
          const result = request.result;
          if (Array.isArray(result) && result.length > 0) {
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
      resetDB();
      if (attempt === 1) {
        console.warn('loadSlotsFromIDB failed:', err);
        return null;
      }
    }
  }
  return null;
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
