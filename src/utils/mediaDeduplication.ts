/**
 * Image Asset Pointer Deduplication
 * 
 * Replaces repetitive and massive base64 image strings (album covers, single art, 
 * profile avatars, banner headers, chart history entry covers, social media attachments) 
 * with compact pointer references (#img_1, #img_2, etc.) stored in a single internal 
 * media map dictionary (_mediaMap).
 * 
 * When loaded or imported, restoreDeduplicatedImages seamlessly reconstructs 100% of 
 * original image data across every song, chart week, and tweet with bit-for-bit fidelity.
 */

export interface DeduplicationStats {
  uniqueImages: number;
  replacedPointers: number;
  estimatedBytesSaved: number;
}

/**
 * Checks if a string represents an image or heavy media asset suitable for deduplication.
 */
function isMediaString(val: unknown, key?: string): boolean {
  if (typeof val !== 'string' || !val) return false;
  if (val.startsWith('#img_')) return false;

  // Explicit base64 data URLs (images, audio, blobs)
  if (
    val.startsWith('data:image/') ||
    val.startsWith('blob:') ||
    val.startsWith('data:audio/') ||
    val.startsWith('data:video/') ||
    (val.startsWith('data:') && val.includes(';base64,'))
  ) {
    return true;
  }

  // Cover art, profile pics, headers, media fields with URLs > 80 chars
  const isImageKey = key && [
    'coverArt',
    'originalCoverArt',
    'profilePic',
    'headerPic',
    'media',
    'headerMedia',
    'authorAvatar',
    'avatar',
    'image',
    'photoUrl',
    'bannerUrl',
    'audioUrl',
    'previewUrl',
    'thumbnail',
    'thumbnailUrl',
    'videoUrl',
    'poster'
  ].includes(key);

  if (isImageKey && val.length > 80 && (val.startsWith('http://') || val.startsWith('https://') || val.startsWith('data:'))) {
    return true;
  }

  // Any other large inline string with base64 signature
  if (val.length > 512 && val.includes(';base64,')) {
    return true;
  }

  return false;
}

export interface DeduplicateOptions {
  mutateInPlace?: boolean;
}

function safeDeepClone<T>(input: T): T {
  const seen = new WeakMap<object, any>();
  const cloneNode = (val: any): any => {
    if (val === null || typeof val !== 'object') return val;
    if (typeof window !== 'undefined' && (val instanceof HTMLElement || val === window || val === document)) {
      return undefined;
    }
    if (seen.has(val)) return seen.get(val);
    if (val instanceof Date) return new Date(val.getTime());
    if (Array.isArray(val)) {
      const arrCopy: any[] = new Array(val.length);
      seen.set(val, arrCopy);
      for (let i = 0; i < val.length; i++) {
        arrCopy[i] = cloneNode(val[i]);
      }
      return arrCopy;
    }
    const objCopy: Record<string, any> = {};
    seen.set(val, objCopy);
    const keys = Object.keys(val);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const v = val[k];
      if (v !== undefined && typeof v !== 'function' && typeof v !== 'symbol') {
        objCopy[k] = cloneNode(v);
      }
    }
    return objCopy;
  };
  return cloneNode(input);
}

/**
 * Deduplicates all image assets across an ArtistProfile.
 * Returns a profile with pointers and the attached _mediaMap dictionary.
 * Pass { mutateInPlace: true } when the caller already owns an isolated clone (such as inside a Web Worker).
 */
export function deduplicateProfileImages(
  profile: any,
  options?: DeduplicateOptions
): { 
  profile: any; 
  mediaMap: Record<string, string>;
  stats: DeduplicationStats;
} {
  if (!profile || typeof profile !== 'object') {
    return { profile, mediaMap: {}, stats: { uniqueImages: 0, replacedPointers: 0, estimatedBytesSaved: 0 } };
  }

  let workingCopy: any;
  if (options?.mutateInPlace) {
    workingCopy = profile;
  } else {
    // Deep clone working copy to ensure the active React state is never mutated
    try {
      workingCopy = structuredClone(profile);
    } catch {
      try {
        workingCopy = safeDeepClone(profile);
      } catch {
        workingCopy = JSON.parse(JSON.stringify(profile));
      }
    }
  }

  const existingMap =
    (workingCopy._mediaMap && typeof workingCopy._mediaMap === 'object' ? workingCopy._mediaMap : null) ||
    (workingCopy.__mediaMap && typeof workingCopy.__mediaMap === 'object' ? workingCopy.__mediaMap : null);

  const imageToId = new Map<string, string>();
  const mediaMap: Record<string, string> = existingMap ? { ...existingMap } : {};
  let counter = 0;
  if (existingMap) {
    for (const [k, v] of Object.entries(existingMap)) {
      if (typeof v === 'string' && v) {
        imageToId.set(v, k);
      }
      const match = /^#img_(\d+)$/.exec(k);
      if (match) {
        const idx = parseInt(match[1], 10);
        if (idx > counter) counter = idx;
      }
    }
  }
  let replacedCount = 0;
  let savedBytes = 0;

  const getOrAssignPointer = (val: string): string => {
    let pointer = imageToId.get(val);
    if (!pointer) {
      do {
        counter++;
        pointer = `#img_${counter}`;
      } while (Object.prototype.hasOwnProperty.call(mediaMap, pointer));
      imageToId.set(val, pointer);
      mediaMap[pointer] = val;
    } else {
      replacedCount++;
      savedBytes += val.length - pointer.length;
    }
    return pointer;
  };

  // Stack-based traversal to safely handle deeply nested structures without recursion limits
  const stack: { obj: any; parentKey?: string }[] = [{ obj: workingCopy }];
  const seen = new Set<any>([workingCopy]);

  while (stack.length > 0) {
    const item = stack.pop();
    if (!item || !item.obj || typeof item.obj !== 'object') continue;
    const current = item.obj;

    if (Array.isArray(current)) {
      for (let i = 0; i < current.length; i++) {
        const val = current[i];
        if (typeof val === 'string' && isMediaString(val, item.parentKey)) {
          current[i] = getOrAssignPointer(val);
        } else if (val && typeof val === 'object' && !seen.has(val)) {
          seen.add(val);
          stack.push({ obj: val, parentKey: item.parentKey });
        }
      }
    } else {
      for (const key of Object.keys(current)) {
        if (key === '_mediaMap' || key === '__mediaMap') continue;
        const val = current[key];
        if (typeof val === 'string' && isMediaString(val, key)) {
          current[key] = getOrAssignPointer(val);
        } else if (val && typeof val === 'object' && !seen.has(val)) {
          seen.add(val);
          stack.push({ obj: val, parentKey: key });
        }
      }
    }
  }

  if (counter > 0 || Object.keys(mediaMap).length > 0) {
    workingCopy._mediaMap = mediaMap;
    if (workingCopy.__mediaMap) {
      delete workingCopy.__mediaMap;
    }
  }

  return {
    profile: workingCopy,
    mediaMap,
    stats: {
      uniqueImages: counter,
      replacedPointers: replacedCount,
      estimatedBytesSaved: savedBytes
    }
  };
}

/**
 * Restores all deduplicated image pointers (#img_X) back to their full bit-for-bit
 * base64 / URL strings from the embedded _mediaMap dictionary.
 */
export function restoreDeduplicatedImages<T = any>(data: T): T {
  if (!data || typeof data !== 'object') return data;
  const target: any = data;
  const mediaMap = target._mediaMap || target.__mediaMap;

  if (!mediaMap || typeof mediaMap !== 'object') {
    return data;
  }

  // Stack-based non-recursive traversal
  const stack: any[] = [target];
  const seen = new Set<any>([target]);

  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || typeof current !== 'object') continue;

    if (Array.isArray(current)) {
      for (let i = 0; i < current.length; i++) {
        const val = current[i];
        if (
          typeof val === 'string' &&
          val.length > 0 &&
          val.length <= 64 &&
          Object.prototype.hasOwnProperty.call(mediaMap, val) &&
          typeof mediaMap[val] === 'string'
        ) {
          current[i] = mediaMap[val];
        } else if (val && typeof val === 'object' && !seen.has(val)) {
          seen.add(val);
          stack.push(val);
        }
      }
    } else {
      for (const key of Object.keys(current)) {
        if (key === '_mediaMap' || key === '__mediaMap') continue;
        const val = current[key];
        if (
          typeof val === 'string' &&
          val.length > 0 &&
          val.length <= 64 &&
          Object.prototype.hasOwnProperty.call(mediaMap, val) &&
          typeof mediaMap[val] === 'string'
        ) {
          current[key] = mediaMap[val];
        } else if (val && typeof val === 'object' && !seen.has(val)) {
          seen.add(val);
          stack.push(val);
        }
      }
    }
  }

  delete target._mediaMap;
  delete target.__mediaMap;

  return target;
}
