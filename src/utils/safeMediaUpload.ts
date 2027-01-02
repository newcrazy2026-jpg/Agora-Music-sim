import { compressImageFile } from './imageUtils';

export interface SafeMediaResult {
  url: string;
  isVideo: boolean;
  isGif: boolean;
  isSessionOnly: boolean;
}

const MAX_INLINE_VIDEO_BYTES = 0; // Always stream videos via zero-copy blob URLs so RAM / JSON / IDB never crash
const MAX_INLINE_GIF_BYTES = 0; // Always stream animated GIFs via zero-copy blob URLs so GIF decoding & saves never crash
const MAX_INLINE_IMAGE_FALLBACK_BYTES = 700 * 1024;

export function safeCreateObjectUrl(file: File | Blob): string | null {
  try {
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      return URL.createObjectURL(file);
    }
  } catch {
    // Ignore unsupported or failed object URL creation
  }
  return null;
}

export function isVideoLikeFile(file: File): boolean {
  if (file.type && file.type.toLowerCase().startsWith('video/')) return true;
  return /\.(mp4|mov|m4v|webm|ogv|avi|mkv|3gp)$/i.test(file.name || '');
}

export function isGifLikeFile(file: File): boolean {
  if (file.type && file.type.toLowerCase() === 'image/gif') return true;
  return /\.gif$/i.test(file.name || '');
}

export function isImageLikeFile(file: File): boolean {
  if (file.type && file.type.toLowerCase().startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || '');
}

export function isVideoMediaUrl(url?: string | null, isVideoHint?: boolean): boolean {
  if (!url || typeof url !== 'string') return false;
  if (isVideoHint === true) return true;
  if (url.startsWith('data:video/')) return true;
  return /\.(mp4|mov|m4v|webm|ogv|avi|mkv|3gp)(\?|#|$)/i.test(url);
}

function readDataUrlSafe(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => {
        resolve(typeof reader.result === 'string' && reader.result ? reader.result : null);
      };
      reader.onerror = () => resolve(null);
      reader.onabort = () => resolve(null);
      reader.readAsDataURL(file);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Safely loads any uploaded photo, animated GIF, or video without ever crashing the browser.
 * - Static photos are resized & compressed via canvas.
 * - Animated GIFs & videos always use zero-copy blob object URLs so playback stays smooth and RAM / save files never crash.
 */
export async function loadSafeMediaFile(
  file: File | null | undefined,
  options?: {
    allowVideo?: boolean;
    maxDim?: number;
    quality?: number;
    preferObjectUrlForVideo?: boolean;
  }
): Promise<SafeMediaResult | null> {
  if (!file) return null;

  try {
    const isVideo = isVideoLikeFile(file);
    const isGif = isGifLikeFile(file);
    const isImage = isImageLikeFile(file);

    if (isVideo) {
      if (options?.allowVideo === false) {
        return null;
      }
      if (!options?.preferObjectUrlForVideo && MAX_INLINE_VIDEO_BYTES > 0 && file.size <= MAX_INLINE_VIDEO_BYTES) {
        const dataUrl = await readDataUrlSafe(file);
        if (dataUrl) {
          return { url: dataUrl, isVideo: true, isGif: false, isSessionOnly: false };
        }
      }
      const blobUrl = safeCreateObjectUrl(file);
      if (blobUrl) {
        return { url: blobUrl, isVideo: true, isGif: false, isSessionOnly: true };
      }
      return null;
    }

    if (isGif) {
      if (MAX_INLINE_GIF_BYTES > 0 && file.size <= MAX_INLINE_GIF_BYTES) {
        const dataUrl = await readDataUrlSafe(file);
        if (dataUrl) {
          return { url: dataUrl, isVideo: false, isGif: true, isSessionOnly: false };
        }
      }
      const blobUrl = safeCreateObjectUrl(file);
      if (blobUrl) {
        return { url: blobUrl, isVideo: false, isGif: true, isSessionOnly: true };
      }
      return null;
    }

    if (isImage) {
      try {
        const compressed = await compressImageFile(file, options?.maxDim ?? 800, options?.quality ?? 0.8);
        if (compressed && compressed.length <= MAX_INLINE_IMAGE_FALLBACK_BYTES * 2) {
          return { url: compressed, isVideo: false, isGif: false, isSessionOnly: false };
        }
      } catch {
        // Fall through to safe fallback
      }
      if (file.size <= MAX_INLINE_IMAGE_FALLBACK_BYTES) {
        const dataUrl = await readDataUrlSafe(file);
        if (dataUrl) {
          return { url: dataUrl, isVideo: false, isGif: false, isSessionOnly: false };
        }
      }
      const blobUrl = safeCreateObjectUrl(file);
      if (blobUrl) {
        return { url: blobUrl, isVideo: false, isGif: false, isSessionOnly: true };
      }
      return null;
    }

    // Unknown file type: never read huge raw binaries into JS heap
    if (file.size <= MAX_INLINE_IMAGE_FALLBACK_BYTES) {
      const dataUrl = await readDataUrlSafe(file);
      if (dataUrl) {
        return { url: dataUrl, isVideo: false, isGif: false, isSessionOnly: false };
      }
    }
    const blobUrl = safeCreateObjectUrl(file);
    return blobUrl ? { url: blobUrl, isVideo: false, isGif: false, isSessionOnly: true } : null;
  } catch {
    const fallbackUrl = safeCreateObjectUrl(file);
    if (fallbackUrl) {
      return {
        url: fallbackUrl,
        isVideo: isVideoLikeFile(file),
        isGif: isGifLikeFile(file),
        isSessionOnly: true,
      };
    }
    return null;
  }
}

export function isVideoOrGifMime(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  return (
    url.startsWith('data:video/') ||
    url.startsWith('data:image/gif') ||
    /\.(mp4|mov|m4v|webm|ogv|gif)(\?|#|$)/i.test(url)
  );
}
