import { SaveSlotData } from '../../types';
import { deduplicateProfileImages, restoreDeduplicatedImages } from './mediaDeduplication';
import { createChunkedJsonChunks } from './chunkedBlobWriter';
import { compressChunksToBuffers, gunzipBytesWithNativeFallback } from './compressionUtils';

const DB_NAME = 'AgoraMusicDatabase';
const DB_VERSION = 2;
const STORE_SLOTS = 'slots';
const STORE_META = 'metadata';
const STORE_SLOT_CHUNKS = 'slot_chunks';

const DIRECT_PUT_MAX_BYTES = 6 * 1024 * 1024;
const IDB_CHUNK_SIZE = 1536 * 1024; // 1.5MB per chunk to stay well below WebKit/Chromium IPC limits

let dbPromise: Promise<IDBDatabase> | null = null;
let persistenceRequested = false;

function resetDB() {
  dbPromise = null;
}

function requestPersistentStorageOnce() {
  if (persistenceRequested || typeof navigator === 'undefined') return;
  persistenceRequested = true;
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      navigator.storage.persist().catch(() => {});
    }
  } catch {}
}

function getDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  requestPersistentStorageOnce();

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
      if (!db.objectStoreNames.contains(STORE_SLOT_CHUNKS)) {
        db.createObjectStore(STORE_SLOT_CHUNKS, { keyPath: 'chunkKey' });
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

function estimateQuickSize(val: any, maxProbe = DIRECT_PUT_MAX_BYTES + 100000, seen = new WeakSet<object>(), depth = 0): number {
  if (val === null || val === undefined) return 4;
  const t = typeof val;
  if (t === 'string') return val.length + 2;
  if (t === 'number' || t === 'boolean') return 10;
  if (t !== 'object' || depth > 24) return 4;
  if (seen.has(val)) return 4;
  seen.add(val);
  let total = 2;
  if (Array.isArray(val)) {
    for (let i = 0; i < val.length; i++) {
      total += estimateQuickSize(val[i], maxProbe, seen, depth + 1) + 1;
      if (total > maxProbe) return total;
    }
    return total;
  }
  const keys = Object.keys(val);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    total += k.length + 4 + estimateQuickSize(val[k], maxProbe, seen, depth + 1);
    if (total > maxProbe) return total;
  }
  return total;
}

function splitBytesIntoChunks(bytes: Uint8Array, chunkSize: number): Uint8Array[] {
  const result: Uint8Array[] = [];
  for (let offset = 0; offset < bytes.byteLength; offset += chunkSize) {
    result.push(bytes.slice(offset, Math.min(bytes.byteLength, offset + chunkSize)));
  }
  return result.length > 0 ? result : [new Uint8Array(0)];
}

function concatBuffersToUint8Array(buffers: ArrayBuffer[]): Uint8Array {
  let total = 0;
  for (let i = 0; i < buffers.length; i++) total += buffers[i].byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (let i = 0; i < buffers.length; i++) {
    out.set(new Uint8Array(buffers[i]), offset);
    offset += buffers[i].byteLength;
  }
  return out;
}

function concatUint8ArraysLocal(chunks: Uint8Array[]): Uint8Array {
  if (chunks.length === 1) return chunks[0];
  let total = 0;
  for (let i = 0; i < chunks.length; i++) total += chunks[i].byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    out.set(chunks[i], offset);
    offset += chunks[i].byteLength;
  }
  return out;
}

async function deleteChunksForSlot(db: IDBDatabase, slotId: number, keepGen?: string): Promise<void> {
  if (!db.objectStoreNames.contains(STORE_SLOT_CHUNKS)) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction([STORE_SLOT_CHUNKS], 'readwrite');
      const store = tx.objectStore(STORE_SLOT_CHUNKS);
      const prefix = `slot_${slotId}_`;
      const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
      if (!keepGen) {
        const req = store.delete(range);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } else {
        const keepPrefix = `slot_${slotId}_${keepGen}_`;
        const cursorReq = store.openCursor(range);
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (!cursor) return;
          const keyStr = String(cursor.key || '');
          if (!keyStr.startsWith(keepPrefix)) {
            cursor.delete();
          }
          cursor.continue();
        };
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {}
}

async function putDirectSlot(db: IDBDatabase, record: any): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let tx: IDBTransaction;
    try {
      tx = db.transaction([STORE_SLOTS], 'readwrite');
    } catch {
      resetDB();
      resolve(false);
      return;
    }
    const store = tx.objectStore(STORE_SLOTS);
    try {
      store.put(record);
    } catch {
      try {
        store.put(toCloneableSlot(record));
      } catch {
        resolve(false);
        return;
      }
    }
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
    tx.onabort = () => resolve(false);
  });
}

async function putChunkedSlot(db: IDBDatabase, compactSlot: SaveSlotData): Promise<boolean> {
  if (!db.objectStoreNames.contains(STORE_SLOT_CHUNKS)) {
    return putDirectSlot(db, compactSlot);
  }

  const jsonChunks = createChunkedJsonChunks(compactSlot);
  let payloadBytes: Uint8Array;
  let compressed = false;

  const compressedBuffers = await compressChunksToBuffers(jsonChunks);
  if (compressedBuffers && compressedBuffers.length > 0) {
    payloadBytes = concatBuffersToUint8Array(compressedBuffers);
    compressed = true;
  } else {
    payloadBytes = concatUint8ArraysLocal(jsonChunks);
  }

  const pieces = splitBytesIntoChunks(payloadBytes, IDB_CHUNK_SIZE);
  const gen = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const writeBatch = (start: number, end: number): Promise<boolean> =>
    new Promise<boolean>((resolve) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction([STORE_SLOT_CHUNKS], 'readwrite');
      } catch {
        resolve(false);
        return;
      }
      const store = tx.objectStore(STORE_SLOT_CHUNKS);
      try {
        for (let i = start; i < end; i++) {
          store.put({
            chunkKey: `slot_${compactSlot.id}_${gen}_${String(i).padStart(5, '0')}`,
            slotId: compactSlot.id,
            gen,
            index: i,
            data: pieces[i],
          });
        }
      } catch {
        resolve(false);
        return;
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    });

  // Write new generation chunks in small batches WITHOUT deleting the previous working save first
  for (let i = 0; i < pieces.length; i += 4) {
    const end = Math.min(pieces.length, i + 4);
    let ok = await writeBatch(i, end);
    if (!ok && end - i > 1) {
      ok = true;
      for (let j = i; j < end; j++) {
        if (!(await writeBatch(j, j + 1))) {
          ok = false;
          break;
        }
      }
    }
    if (!ok) {
      // Clean up only the failed incomplete generation; previous committed save remains intact
      await deleteChunksForSlot(db, compactSlot.id).catch(() => {});
      return false;
    }
  }

  // Atomically flip the manifest in STORE_SLOTS to point to the new generation
  const manifest = {
    id: compactSlot.id,
    isEmpty: false,
    lastPlayed: compactSlot.lastPlayed || null,
    _chunked: true,
    compressed,
    chunkCount: pieces.length,
    gen,
  };
  const manifestOk = await putDirectSlot(db, manifest);
  if (!manifestOk) return false;

  // Now that the new manifest is committed, purge older generation chunks cleanly
  await deleteChunksForSlot(db, compactSlot.id, gen);
  return true;
}

async function saveSingleSlotToIDB(db: IDBDatabase, slot: SaveSlotData): Promise<boolean> {
  if (slot.isEmpty || !slot.artist) {
    await deleteChunksForSlot(db, slot.id);
    return putDirectSlot(db, { id: slot.id, isEmpty: true });
  }

  // Deduplicate repetitive base64 image strings before saving to IDB so massive careers shrink 5x-20x
  let compactArtist = slot.artist;
  try {
    compactArtist = deduplicateProfileImages(slot.artist).profile;
  } catch {
    compactArtist = slot.artist;
  }

  const compactSlot: SaveSlotData = {
    id: slot.id,
    isEmpty: false,
    artist: compactArtist,
    lastPlayed: slot.lastPlayed || undefined,
  };

  const approxBytes = estimateQuickSize(compactSlot);
  if (approxBytes <= DIRECT_PUT_MAX_BYTES) {
    const directOk = await putDirectSlot(db, compactSlot);
    if (directOk) {
      await deleteChunksForSlot(db, slot.id);
      return true;
    }
  }

  // For massive saves (>6MB even after media deduplication) or if direct put fails, store compressed chunks
  return putChunkedSlot(db, compactSlot);
}

const lastSavedArtistRef = new Map<number, { isEmpty: boolean; artist: any; lastPlayed?: string | null }>();
let idbWriteQueue: Promise<boolean> = Promise.resolve(true);

/**
 * Saves save slots to IndexedDB per-slot in isolated transactions.
 * Serializes concurrent writes to prevent chunk-write races and skips inactive slots whose artist reference is unchanged.
 */
export function saveSlotsToIDB(slots: SaveSlotData[], force = false): Promise<boolean> {
  const run = async (): Promise<boolean> => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const db = await getDB();
        let allOk = true;
        for (const slot of slots) {
          if (!slot || typeof slot.id !== 'number') continue;
          const prev = lastSavedArtistRef.get(slot.id);
          const isEmpty = Boolean(slot.isEmpty || !slot.artist);
          if (
            !force &&
            prev &&
            prev.isEmpty === isEmpty &&
            prev.artist === (slot.artist ?? null) &&
            prev.lastPlayed === (slot.lastPlayed ?? null)
          ) {
            continue;
          }
          const ok = await saveSingleSlotToIDB(db, slot);
          if (ok) {
            lastSavedArtistRef.set(slot.id, {
              isEmpty,
              artist: slot.artist ?? null,
              lastPlayed: slot.lastPlayed ?? null,
            });
          } else {
            allOk = false;
          }
        }
        if (allOk) return true;
        if (attempt === 0) resetDB();
      } catch (err) {
        resetDB();
        if (attempt === 1) {
          console.warn('saveSlotsToIDB failed:', err);
          return false;
        }
      }
    }
    return false;
  };

  const next = idbWriteQueue.then(run, run);
  idbWriteQueue = next.catch(() => false);
  return next;
}

async function getSingleSlotRecord(db: IDBDatabase, slotId: number): Promise<any | undefined> {
  return new Promise<any>((resolve, reject) => {
    let tx: IDBTransaction;
    try {
      tx = db.transaction([STORE_SLOTS], 'readonly');
    } catch (err) {
      reject(err);
      return;
    }
    const store = tx.objectStore(STORE_SLOTS);
    const req = store.get(slotId);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error(`Failed to read slot ${slotId}`));
  });
}

async function loadChunkedSlotRecord(db: IDBDatabase, manifest: any): Promise<SaveSlotData | null> {
  const slotId = manifest.id;
  const chunkCount = Number(manifest.chunkCount) || 0;
  if (chunkCount <= 0 || !db.objectStoreNames.contains(STORE_SLOT_CHUNKS)) {
    return null;
  }

  const readChunkKey = (chunkKey: string) =>
    new Promise<any>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction([STORE_SLOT_CHUNKS], 'readonly');
      } catch (err) {
        reject(err);
        return;
      }
      const store = tx.objectStore(STORE_SLOT_CHUNKS);
      const req = store.get(chunkKey);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error(`Failed reading chunk ${chunkKey}`));
    });

  const genPrefix = manifest.gen ? `${manifest.gen}_` : '';
  const chunkBuffers: Uint8Array[] = [];
  for (let i = 0; i < chunkCount; i++) {
    const idxStr = String(i).padStart(5, '0');
    let chunkRec = await readChunkKey(`slot_${slotId}_${genPrefix}${idxStr}`);
    if ((!chunkRec || !chunkRec.data) && genPrefix) {
      chunkRec = await readChunkKey(`slot_${slotId}_${idxStr}`);
    }

    if (!chunkRec || !chunkRec.data) {
      return null;
    }
    const bytes = chunkRec.data instanceof Uint8Array ? chunkRec.data : new Uint8Array(chunkRec.data);
    chunkBuffers.push(bytes);
  }

  let fullBytes = concatUint8ArraysLocal(chunkBuffers);
  if (manifest.compressed) {
    fullBytes = await gunzipBytesWithNativeFallback(fullBytes);
  }

  const jsonText = new TextDecoder('utf-8', { fatal: false }).decode(fullBytes);
  const parsed = JSON.parse(jsonText) as SaveSlotData;
  if (parsed && parsed.artist && ((parsed.artist as any)._mediaMap || (parsed.artist as any).__mediaMap)) {
    parsed.artist = restoreDeduplicatedImages(parsed.artist);
  }
  return parsed;
}

/**
 * Loads slots 0..2 from IndexedDB individually (preventing one huge slot from failing a single getAll() IPC),
 * transparently reassembling chunked/compressed saves and restoring deduplicated images.
 */
export async function loadSlotsFromIDB(): Promise<SaveSlotData[] | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const db = await getDB();
      let foundAnyRecord = false;
      const slots: SaveSlotData[] = [];

      for (const id of [0, 1, 2]) {
        try {
          const rec = await getSingleSlotRecord(db, id);
          if (!rec) {
            slots.push({ id, isEmpty: true });
            continue;
          }
          foundAnyRecord = true;

          if (rec._chunked) {
            try {
              const reassembled = await loadChunkedSlotRecord(db, rec);
              if (reassembled && reassembled.artist) {
                slots.push(reassembled);
                continue;
              }
            } catch (chunkErr) {
              console.warn(`Failed to reassemble chunked slot ${id}:`, chunkErr);
            }
            slots.push({ id, isEmpty: true, _idbLoadFailed: true } as any);
            continue;
          }

          if (!rec.isEmpty && rec.artist && (rec.artist._mediaMap || rec.artist.__mediaMap)) {
            try {
              rec.artist = restoreDeduplicatedImages(rec.artist);
            } catch (restoreErr) {
              console.warn(`Failed to restore media map for slot ${id}:`, restoreErr);
            }
          }
          slots.push(rec as SaveSlotData);
        } catch (slotErr) {
          console.warn(`loadSlotsFromIDB slot ${id} error:`, slotErr);
          slots.push({ id, isEmpty: true });
        }
      }

      return foundAnyRecord ? slots : null;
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
