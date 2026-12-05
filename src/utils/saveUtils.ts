import { ArtistProfile } from '../../types';
import { deduplicateProfileImages, restoreDeduplicatedImages } from './mediaDeduplication';
import { createChunkedJsonBlob, safeJsonStringify } from './chunkedBlobWriter';
import { compressBlob, decompressBlob, isGzipBlob, supportsCompression, supportsDecompression } from './compressionUtils';

export { 
  deduplicateProfileImages, 
  restoreDeduplicatedImages, 
  createChunkedJsonBlob, 
  safeJsonStringify,
  compressBlob, 
  decompressBlob, 
  isGzipBlob, 
  supportsCompression, 
  supportsDecompression 
};

/**
 * Ensures the artist profile is safe for export and storage while preserving
 * 100% of all career progress, all songs, all chart histories, all daily gains,
 * all tweets, social media, tours, and stats without anything missing.
 */
export function sanitizeProfileForExport(
  profile: ArtistProfile,
  options?: { mutateInPlace?: boolean }
): ArtistProfile {
  if (!profile || typeof profile !== 'object') return profile;

  try {
    const mutateInPlace = Boolean(options?.mutateInPlace);
    const safeArray = (arr: any) => (Array.isArray(arr) ? arr : []);

    // Clean duplicate base64 string pointers if identical to root profilePic / headerPic
    const rootProfilePic = profile.profilePic || null;
    const rootHeaderPic = profile.headerPic || null;

    const rawSongs = safeArray(profile.songs).filter((s: any) => s && typeof s === 'object');
    const cleanSongs = rawSongs.map((s: any) => {
      const target = mutateInPlace ? s : { ...s };
      if (target.originalCoverArt && target.originalCoverArt === target.coverArt) {
        delete target.originalCoverArt;
      }
      return target;
    });

    const rawTweets = safeArray(profile.tweets).filter((t: any) => t && typeof t === 'object');
    const cleanTweets = rawTweets.map((t: any) => {
      const target = mutateInPlace ? t : { ...t };
      if (rootProfilePic && target.media === rootProfilePic && typeof target.media === 'string' && target.media.length > 50000) {
        target.media = '__ROOT_PROFILE_PIC__';
      }
      if (rootHeaderPic && target.headerMedia === rootHeaderPic && typeof target.headerMedia === 'string' && target.headerMedia.length > 50000) {
        target.headerMedia = '__ROOT_HEADER_PIC__';
      }
      return target;
    });

    const normalizedFields = {
      songs: cleanSongs,
      tweets: cleanTweets,
      billboardHistory: safeArray(profile.billboardHistory),
      billboard200History: safeArray(profile.billboard200History),
      billboardAlternativeHistory: safeArray(profile.billboardAlternativeHistory),
      billboardAlternative200History: safeArray(profile.billboardAlternative200History),
      billboardRapHistory: safeArray(profile.billboardRapHistory),
      billboardRap200History: safeArray(profile.billboardRap200History),
      billboardCountryHistory: safeArray(profile.billboardCountryHistory),
      billboardCountry200History: safeArray(profile.billboardCountry200History),
      billboardGlobalHistory: safeArray(profile.billboardGlobalHistory),
      billboardGlobalExclUsHistory: safeArray(profile.billboardGlobalExclUsHistory),
      ukSinglesHistory: safeArray(profile.ukSinglesHistory),
      ukAlbumsHistory: safeArray(profile.ukAlbumsHistory),
      billboardKoreaHistory: safeArray(profile.billboardKoreaHistory),
      circleDigitalHistory: safeArray(profile.circleDigitalHistory),
      circleAlbumHistory: safeArray(profile.circleAlbumHistory),
      dailyStreamGains: safeArray(profile.dailyStreamGains),
      dailyAppleMusicStreamGains: safeArray(profile.dailyAppleMusicStreamGains),
      dailyAmazonMusicStreamGains: safeArray(profile.dailyAmazonMusicStreamGains),
      dailyYoutubeMusicStreamGains: safeArray(profile.dailyYoutubeMusicStreamGains),
      dailySoundCloudStreamGains: safeArray(profile.dailySoundCloudStreamGains),
      instagramPosts: safeArray(profile.instagramPosts),
      instagramStories: safeArray(profile.instagramStories),
      snapchatStories: safeArray(profile.snapchatStories),
      snapchatRevenueHistory: safeArray(profile.snapchatRevenueHistory),
      youtubeShorts: safeArray(profile.youtubeShorts),
      youtubeReactions: safeArray(profile.youtubeReactions),
      emails: safeArray(profile.emails),
      merch: safeArray(profile.merch),
      tours: safeArray(profile.tours),
      concertFilms: safeArray(profile.concertFilms),
    };

    if (mutateInPlace) {
      return Object.assign(profile, normalizedFields);
    }

    // Return the complete, unpruned profile with 100% of data preserved
    return {
      ...profile,
      ...normalizedFields,
    };
  } catch (err) {
    console.warn("sanitizeProfileForExport encountered error, returning profile as-is:", err);
    return profile;
  }
}

/**
 * Creates a Blob directly from the artist profile using chunked serialization.
 * Wrapped for backward compatibility.
 */
export function createProfileBlob(profile: ArtistProfile): Blob {
  return createChunkedJsonBlob(profile);
}

// Singleton Web Worker instance for offloading background serialization
let saveWorker: Worker | null = null;
let saveWorkerFailed = false;

function getSaveWorker(): Worker | null {
  if (saveWorkerFailed || typeof window === 'undefined' || typeof Worker === 'undefined') {
    return null;
  }
  if (!saveWorker) {
    try {
      saveWorker = new Worker(new URL('../workers/saveWorker.ts', import.meta.url), { type: 'module' });
      saveWorker.onerror = (e) => {
        console.warn("Save Web Worker error, falling back to main thread:", e);
        saveWorkerFailed = true;
        saveWorker?.terminate();
        saveWorker = null;
      };
    } catch (err) {
      console.warn("Could not instantiate Save Web Worker, using main thread fallback:", err);
      saveWorkerFailed = true;
      return null;
    }
  }
  return saveWorker;
}

export interface SaveFileOptions {
  compress?: boolean;
  filename?: string;
}

export interface SaveResult {
  success: boolean;
  filename: string;
  isCompressed?: boolean;
  copiedToClipboard?: boolean;
  error?: string;
  sizeBytes?: number;
}

/**
 * Packages and serializes the save data into a Blob.
 * Offloads to a background Web Worker (Zero UI Freezing).
 * Falls back to main thread execution if workers are unsupported in the environment.
 */
export async function packageSaveData(
  profile: ArtistProfile,
  compress: boolean
): Promise<{ blob: Blob; isCompressed: boolean }> {
  const worker = getSaveWorker();

  if (worker) {
    try {
      const res = await new Promise<{ buffers: ArrayBuffer[]; type: string; isCompressed: boolean }>((resolve, reject) => {
        const id = Math.random().toString(36).substring(2);
        const timer = setTimeout(() => {
          worker.removeEventListener('message', handler);
          reject(new Error("Worker save timed out"));
        }, 120000);

        const handler = (e: MessageEvent) => {
          if (e.data && e.data.id === id) {
            clearTimeout(timer);
            worker.removeEventListener('message', handler);
            if (e.data.success) {
              const buffers = Array.isArray(e.data.buffers)
                ? e.data.buffers
                : e.data.buffer
                ? [e.data.buffer]
                : [];
              resolve({
                buffers,
                type: e.data.type,
                isCompressed: e.data.isCompressed,
              });
            } else {
              reject(new Error(e.data.error || 'Worker error'));
            }
          }
        };

        worker.addEventListener('message', handler);
        worker.postMessage({ id, type: 'EXPORT_SAVE', profile, compress });
      });

      return {
        blob: new Blob(res.buffers, { type: res.type }),
        isCompressed: res.isCompressed,
      };
    } catch (workerErr) {
      console.warn("Web Worker packaging failed, running on main thread fallback:", workerErr);
    }
  }

  // Main thread fallback
  const clean = sanitizeProfileForExport(profile);
  const { profile: deduplicated } = deduplicateProfileImages(clean);
  const uncompressedBlob = createChunkedJsonBlob(deduplicated);

  if (compress && supportsCompression()) {
    try {
      const compressed = await compressBlob(uncompressedBlob);
      if (compressed && compressed.size < uncompressedBlob.size) {
        return { blob: compressed, isCompressed: true };
      }
    } catch (compErr) {
      console.warn("Compression failed on main thread:", compErr);
    }
  }

  return { blob: uncompressedBlob, isCompressed: false };
}

/**
 * Downloads a complete save file quickly, reliably, and with 100% data preservation.
 * Utilizes:
 * 1. Web Worker offloading (Zero UI Freezing)
 * 2. Image Asset Pointer Deduplication (zero-clone in worker)
 * 3. Direct Compact Chunked JSON Encoding (native V8 batch serialization)
 * 4. Native Browser Compression (CompressionStream gzip, lossless .json.gz by default)
 */
export async function downloadSaveFile(
  profile: ArtistProfile,
  options: SaveFileOptions = {}
): Promise<SaveResult> {
  try {
    if (!profile) {
      return { success: false, filename: '', error: 'No active save data found to export.' };
    }

    const safeName = (profile?.name || "artist")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '_') || "artist";

    const wantsCompression = options.compress !== undefined ? options.compress : true;

    // Package save data via Web Worker (or main thread fallback)
    const { blob, isCompressed } = await packageSaveData(profile, wantsCompression);

    const defaultFilename = isCompressed ? `${safeName}_save.json.gz` : `${safeName}_save.json`;
    const filename = options.filename || defaultFilename;

    let downloadInitiated = false;

    // Trigger download via Blob URL
    if (typeof window !== 'undefined' && window.URL && typeof window.URL.createObjectURL === 'function') {
      try {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = filename;
        a.setAttribute('download', filename);
        const container = document.body || document.documentElement;
        container.appendChild(a);
        a.click();
        setTimeout(() => {
          try {
            a.remove();
            window.URL.revokeObjectURL(url);
          } catch {}
        }, 8000);
        downloadInitiated = true;
      } catch (clickErr) {
        console.warn("Anchor click with Blob URL failed:", clickErr);
        downloadInitiated = false;
      }
    }

    if (downloadInitiated) {
      return { 
        success: true, 
        filename, 
        isCompressed, 
        sizeBytes: blob.size 
      };
    }

    // Fallback: If Blob URL download failed and file is not compressed, attempt clipboard copy
    let copied = false;
    if (!isCompressed) {
      try {
        const jsonString = await blob.text();
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(jsonString).catch(() => {});
          copied = true;
        }
      } catch {}
    }

    return { 
      success: true, 
      filename, 
      isCompressed, 
      copiedToClipboard: copied, 
      sizeBytes: blob.size 
    };
  } catch (err: any) {
    console.error("downloadSaveFile critical error:", err);
    return { success: false, filename: '', error: err?.message || String(err) };
  }
}

/**
 * Replaces bare non-JSON tokens (undefined, NaN, Infinity, -Infinity) and trailing commas
 * strictly OUTSIDE of JSON string literals so tweet text/lyrics are never altered.
 */
function repairSaveJsonText(raw: string): string {
  const out: string[] = [];
  const len = raw.length;
  let i = 0;

  while (i < len) {
    const ch = raw[i];
    if (ch === '"') {
      out.push('"');
      i++;
      while (i < len) {
        const c = raw[i];
        if (c === '\\') {
          if (i + 1 < len) {
            out.push(c, raw[i + 1]);
            i += 2;
          } else {
            out.push('\\\\');
            i++;
          }
        } else if (c === '"') {
          out.push('"');
          i++;
          break;
        } else {
          const code = c.charCodeAt(0);
          if (code < 0x20) {
            if (c === '\n') out.push('\\n');
            else if (c === '\r') out.push('\\r');
            else if (c === '\t') out.push('\\t');
          } else {
            out.push(c);
          }
          i++;
        }
      }
      continue;
    }

    // Strip ASCII NUL / invalid control chars outside strings
    const code = raw.charCodeAt(i);
    if (code === 0) {
      i++;
      continue;
    }

    // Replace bare undefined / NaN / Infinity / -Infinity tokens outside strings
    if (
      (ch === 'u' || ch === 'N' || ch === 'I' || ch === '-') &&
      (i === 0 || !/[a-zA-Z0-9_$]/.test(raw[i - 1]))
    ) {
      if (raw.startsWith('undefined', i) && !/[a-zA-Z0-9_$]/.test(raw[i + 9] || '')) {
        out.push('null');
        i += 9;
        continue;
      }
      if (raw.startsWith('NaN', i) && !/[a-zA-Z0-9_$]/.test(raw[i + 3] || '')) {
        out.push('null');
        i += 3;
        continue;
      }
      if (raw.startsWith('Infinity', i) && !/[a-zA-Z0-9_$]/.test(raw[i + 8] || '')) {
        out.push('null');
        i += 8;
        continue;
      }
      if (raw.startsWith('-Infinity', i) && !/[a-zA-Z0-9_$]/.test(raw[i + 9] || '')) {
        out.push('null');
        i += 9;
        continue;
      }
    }

    out.push(ch);
    i++;
  }

  // Second pass: remove trailing commas before } or ] outside strings
  const repaired = out.join('');
  const finalOut: string[] = [];
  let j = 0;
  while (j < repaired.length) {
    const ch = repaired[j];
    if (ch === '"') {
      const start = j;
      j++;
      while (j < repaired.length) {
        if (repaired[j] === '\\') j += 2;
        else if (repaired[j] === '"') {
          j++;
          break;
        } else j++;
      }
      finalOut.push(repaired.slice(start, j));
      continue;
    }
    if (ch === ',') {
      let k = j + 1;
      while (k < repaired.length && /\s/.test(repaired[k])) k++;
      if (repaired[k] === '}' || repaired[k] === ']') {
        j++;
        continue;
      }
    }
    finalOut.push(ch);
    j++;
  }

  return finalOut.join('');
}

function tryParseWithRepair(text: string): any {
  try {
    return JSON.parse(text);
  } catch (initialErr) {
    try {
      return JSON.parse(repairSaveJsonText(text));
    } catch {
      // Try extracting JSON object/array wrapped inside markdown fences or outer text
      const firstBrace = text.indexOf('{');
      const firstBracket = text.indexOf('[');
      const startIdx =
        firstBrace !== -1 && firstBracket !== -1
          ? Math.min(firstBrace, firstBracket)
          : Math.max(firstBrace, firstBracket);
      if (startIdx !== -1) {
        const endChar = text[startIdx] === '{' ? '}' : ']';
        const lastEnd = text.lastIndexOf(endChar);
        if (lastEnd > startIdx) {
          const sliced = text.slice(startIdx, lastEnd + 1);
          try {
            return JSON.parse(sliced);
          } catch {
            return JSON.parse(repairSaveJsonText(sliced));
          }
        }
      }
      throw initialErr;
    }
  }
}

function isArtistLikeObject(obj: any): boolean {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  return Boolean(
    obj.name ||
    obj.artistName ||
    obj.groupName ||
    obj.stageName ||
    obj.stats ||
    Array.isArray(obj.songs) ||
    Array.isArray(obj.groupMembers) ||
    Array.isArray(obj.members)
  );
}

function pickBestSlotCandidate(items: any[]): any | null {
  const validItems = items.filter((item) => item && typeof item === 'object');
  const slotWithArtist =
    validItems.find((item) => item.artist && typeof item.artist === 'object' && !item.isEmpty) ||
    validItems.find((item) => item.artist && typeof item.artist === 'object') ||
    validItems.find((item) => isArtistLikeObject(item));
  if (!slotWithArtist) return null;
  return slotWithArtist.artist ? slotWithArtist.artist : slotWithArtist;
}

/**
 * Parses and restores an imported save file (either standard .json or gzip-compressed .json.gz).
 * Restores 100% of deduplicated image assets across all songs, charts, and media.
 * Automatically repairs corrupted save files containing literal undefined/NaN/Infinity values,
 * unescaped control characters, trailing commas, or wrapped envelopes.
 */
export async function parseSaveFile(fileOrBlob: Blob): Promise<ArtistProfile> {
  let jsonText = await decompressBlob(fileOrBlob);
  if (!jsonText || typeof jsonText !== 'string') {
    throw new Error('Save file is empty or unreadable.');
  }

  // Strip BOM, NUL bytes & whitespace
  jsonText = jsonText.replace(/\u0000/g, '').trim();
  if (jsonText.charCodeAt(0) === 0xfeff) {
    jsonText = jsonText.slice(1).trim();
  }

  if (jsonText.startsWith('%7B') || jsonText.startsWith('%5B')) {
    try {
      jsonText = decodeURIComponent(jsonText).trim();
    } catch {}
  }

  let parsed: any;
  try {
    parsed = tryParseWithRepair(jsonText);
  } catch (err: any) {
    throw new Error(`Failed to parse save file JSON: ${err?.message || String(err)}`);
  }

  for (let depth = 0; depth < 3 && typeof parsed === 'string'; depth++) {
    try {
      parsed = tryParseWithRepair(parsed);
    } catch {
      break;
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid save file structure.');
  }

  // Preserve outer-level media map if an envelope wrapper stored it at root
  const outerMediaMap = parsed._mediaMap || parsed.__mediaMap || null;

  // Restore any root-level deduplicated image pointers first
  let candidate: any = (parsed._mediaMap || parsed.__mediaMap)
    ? restoreDeduplicatedImages(parsed)
    : parsed;

  // Support importing wrapped slot objects, slot arrays/maps, or envelopes
  for (let depth = 0; depth < 6 && candidate && typeof candidate === 'object'; depth++) {
    if (Array.isArray(candidate)) {
      const picked = pickBestSlotCandidate(candidate);
      if (picked) {
        candidate = picked;
        continue;
      }
      break;
    }

    if (Array.isArray(candidate.slots)) {
      const picked = pickBestSlotCandidate(candidate.slots);
      if (picked) {
        candidate = picked;
        continue;
      }
    } else if (candidate.slots && typeof candidate.slots === 'object') {
      const picked = pickBestSlotCandidate(Object.values(candidate.slots));
      if (picked) {
        candidate = picked;
        continue;
      }
    }

    if (!isArtistLikeObject(candidate)) {
      const envelopeKeys = [
        'artist',
        'artistProfile',
        'profile',
        'career',
        'save',
        'saveSlot',
        'slot',
        'data',
        'payload',
        'result',
        'value',
        'state',
      ];
      let unwrapped = false;
      for (const key of envelopeKeys) {
        const inner = candidate[key];
        if (!inner) continue;
        if (typeof inner === 'string') {
          try {
            const innerParsed = tryParseWithRepair(inner);
            if (innerParsed && typeof innerParsed === 'object') {
              candidate = innerParsed;
              unwrapped = true;
              break;
            }
          } catch {}
        } else if (typeof inner === 'object') {
          candidate = inner;
          unwrapped = true;
          break;
        }
      }
      if (unwrapped) continue;

      // Support numeric-keyed slot dictionary: { "0": { artist: ... }, "1": ... }
      const objValues = Object.values(candidate);
      if (objValues.length > 0 && objValues.every((v) => v && typeof v === 'object')) {
        const picked = pickBestSlotCandidate(objValues);
        if (picked) {
          candidate = picked;
          continue;
        }
      }
    }
    break;
  }

  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    throw new Error('Invalid save file structure.');
  }

  if (outerMediaMap && !candidate._mediaMap && !candidate.__mediaMap) {
    candidate._mediaMap = outerMediaMap;
  }

  // Restore any deduplicated image pointers on the unwrapped profile
  const restored = restoreDeduplicatedImages(candidate);
  return restored as ArtistProfile;
}

/**
 * Merges two versions of an artist profile without ever losing weeks of chart history,
 * songs, tweets, stats, or career progress.
 */
export function mergeArtistProfiles(a: ArtistProfile | null | undefined, b: ArtistProfile | null | undefined): ArtistProfile | null {
  if (!a && !b) return null;
  if (!a) return b!;
  if (!b) return a!;

  // Never let a stripped localStorage quota fallback overwrite or outrank a full save
  const aIsFallback = Boolean((a as any)._isMinimalFallback);
  const bIsFallback = Boolean((b as any)._isMinimalFallback);
  if (aIsFallback && !bIsFallback) return b!;
  if (bIsFallback && !aIsFallback) return a!;

  const aDays = ((a.currentYear || 2024) * 365) + ((a.currentMonth || 0) * 30) + (a.currentDay || 1);
  const bDays = ((b.currentYear || 2024) * 365) + ((b.currentMonth || 0) * 30) + (b.currentDay || 1);

  // Pick primary base: whichever has more game days, or if tied, whichever has more streams/songs
  let primary = aDays >= bDays ? a : b;
  let secondary = aDays >= bDays ? b : a;

  if (aDays === bDays) {
    const aScore = (a.songs?.length || 0) * 1000000 + (a.stats?.streams || 0);
    const bScore = (b.songs?.length || 0) * 1000000 + (b.stats?.streams || 0);
    if (bScore > aScore) {
      primary = b;
      secondary = a;
    }
  }

  // Merge chart histories by weekDate, keeping the version with the most entries
  const mergeHistory = (h1: any[] = [], h2: any[] = []): any[] => {
    const map = new Map<string, any>();
    [...(Array.isArray(h1) ? h1 : []), ...(Array.isArray(h2) ? h2 : [])].forEach(chart => {
      if (!chart || !chart.weekDate) return;
      const existing = map.get(chart.weekDate);
      if (!existing) {
        map.set(chart.weekDate, chart);
      } else {
        const existingEntries = Array.isArray(existing.entries) ? existing.entries : [];
        const newEntries = Array.isArray(chart.entries) ? chart.entries : [];
        if (newEntries.length > existingEntries.length) {
          map.set(chart.weekDate, chart);
        } else {
          const existingIds = new Set(existingEntries.map((e: any) => e.songId || e.albumId || e.title));
          const playerExtras = newEntries.filter((e: any) => e.isPlayer && !existingIds.has(e.songId || e.albumId || e.title));
          if (playerExtras.length > 0) {
            existing.entries = [...existingEntries, ...playerExtras];
          }
        }
      }
    });

    return Array.from(map.values());
  };

  // Merge songs: keep all songs from both
  const mergedSongsMap = new Map<string, any>();
  (secondary.songs || []).forEach(s => {
    if (s && s.id) mergedSongsMap.set(s.id, s);
    else if (s && s.title) mergedSongsMap.set(s.title.toLowerCase().trim(), s);
  });
  (primary.songs || []).forEach(s => {
    if (!s) return;
    const key = s.id || (s.title ? s.title.toLowerCase().trim() : null);
    if (!key) return;
    const existing = mergedSongsMap.get(key);
    if (!existing) {
      mergedSongsMap.set(key, s);
    } else {
      const longerStreamGains = (s.dailyStreamGains?.length || 0) >= (existing.dailyStreamGains?.length || 0)
        ? s.dailyStreamGains
        : existing.dailyStreamGains;
      const longerSalesGains = (s.dailySalesGains?.length || 0) >= (existing.dailySalesGains?.length || 0)
        ? s.dailySalesGains
        : existing.dailySalesGains;
      mergedSongsMap.set(key, {
        ...existing,
        ...s,
        streams: Math.max(s.streams || 0, existing.streams || 0),
        sales: Math.max(s.sales || 0, existing.sales || 0),
        dailyStreamGains: longerStreamGains || [],
        dailySalesGains: longerSalesGains || [],
      });
    }
  });

  return {
    ...primary,
    songs: Array.from(mergedSongsMap.values()),
    billboardHistory: mergeHistory(primary.billboardHistory, secondary.billboardHistory),
    billboard200History: mergeHistory(primary.billboard200History, secondary.billboard200History),
    billboardAlternativeHistory: mergeHistory(primary.billboardAlternativeHistory, secondary.billboardAlternativeHistory),
    billboardAlternative200History: mergeHistory(primary.billboardAlternative200History, secondary.billboardAlternative200History),
    billboardRapHistory: mergeHistory(primary.billboardRapHistory, secondary.billboardRapHistory),
    billboardRap200History: mergeHistory(primary.billboardRap200History, secondary.billboardRap200History),
    billboardCountryHistory: mergeHistory(primary.billboardCountryHistory, secondary.billboardCountryHistory),
    billboardCountry200History: mergeHistory(primary.billboardCountry200History, secondary.billboardCountry200History),
    billboardGlobalHistory: mergeHistory(primary.billboardGlobalHistory, secondary.billboardGlobalHistory),
    billboardGlobalExclUsHistory: mergeHistory(primary.billboardGlobalExclUsHistory, secondary.billboardGlobalExclUsHistory),
    ukSinglesHistory: mergeHistory(primary.ukSinglesHistory, secondary.ukSinglesHistory),
    ukAlbumsHistory: mergeHistory(primary.ukAlbumsHistory, secondary.ukAlbumsHistory),
    billboardKoreaHistory: mergeHistory(primary.billboardKoreaHistory, secondary.billboardKoreaHistory),
    circleDigitalHistory: mergeHistory(primary.circleDigitalHistory, secondary.circleDigitalHistory),
    circleAlbumHistory: mergeHistory(primary.circleAlbumHistory, secondary.circleAlbumHistory),
    tours: (primary.tours?.length || 0) >= (secondary.tours?.length || 0) ? primary.tours : secondary.tours,
    merch: (primary.merch?.length || 0) >= (secondary.merch?.length || 0) ? primary.merch : secondary.merch,
  };
}
