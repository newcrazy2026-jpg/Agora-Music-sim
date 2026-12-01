/**
 * Native Browser Compression (CompressionStream / DecompressionStream)
 * 
 * Compresses JSON save data into gzip on-the-fly with 0% data loss.
 * Automatically detects gzipped files upon import and decompresses seamlessly.
 */

export function supportsCompression(): boolean {
  return typeof (globalThis as any).CompressionStream !== 'undefined';
}

export function supportsDecompression(): boolean {
  return typeof (globalThis as any).DecompressionStream !== 'undefined';
}

/**
 * Checks if a Blob or File begins with the standard GZIP magic bytes: 0x1F, 0x8B.
 */
export async function isGzipBlob(blob: Blob): Promise<boolean> {
  if (!blob || blob.size < 2) return false;
  
  // Explicit filename check for File instances
  if ((blob as any).name && typeof (blob as any).name === 'string') {
    const lowerName = (blob as any).name.toLowerCase();
    if (lowerName.endsWith('.gz') || lowerName.endsWith('.gzip')) {
      return true;
    }
  }

  try {
    const head = await blob.slice(0, 2).arrayBuffer();
    const bytes = new Uint8Array(head);
    return bytes[0] === 0x1f && bytes[1] === 0x8b;
  } catch {
    return false;
  }
}

/**
 * Helper to reliably read a Blob as plain text across all browser environments.
 */
async function readBlobAsText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') {
    try {
      return await blob.text();
    } catch {}
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string) || '');
    reader.onerror = () => reject(reader.error || new Error('Failed to read file contents'));
    reader.readAsText(blob);
  });
}

/**
 * Streams Uint8Array chunks directly through CompressionStream('gzip') and returns
 * transferable ArrayBuffers without creating intermediate Blob/Response wrappers.
 */
export async function compressChunksToBuffers(chunks: Uint8Array[]): Promise<ArrayBuffer[] | null> {
  const CS = (globalThis as any).CompressionStream;
  if (!CS || typeof CS !== 'function' || typeof ReadableStream === 'undefined') {
    return null;
  }

  try {
    let idx = 0;
    const sourceStream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (idx < chunks.length) {
          controller.enqueue(chunks[idx++]);
        } else {
          controller.close();
        }
      },
    });
    const compressedStream = sourceStream.pipeThrough(new CS('gzip')) as ReadableStream<Uint8Array>;
    const reader = compressedStream.getReader();
    const outBuffers: ArrayBuffer[] = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        if (
          value.buffer instanceof ArrayBuffer &&
          value.byteOffset === 0 &&
          value.byteLength === value.buffer.byteLength
        ) {
          outBuffers.push(value.buffer);
        } else {
          outBuffers.push(value.slice().buffer);
        }
      }
    }

    return outBuffers;
  } catch (err) {
    console.warn("Streaming gzip compression failed:", err);
    return null;
  }
}

/**
 * Compresses a Blob using the native browser CompressionStream('gzip') API.
 */
export async function compressBlob(blob: Blob): Promise<Blob> {
  const CS = (globalThis as any).CompressionStream;
  if (!CS || typeof CS !== 'function') {
    return blob;
  }

  try {
    const stream = blob.stream().pipeThrough(new CS('gzip'));
    const response = new Response(stream);
    const compressedBlob = await response.blob();
    return compressedBlob;
  } catch (err) {
    console.warn("CompressionStream failed, returning uncompressed blob:", err);
    return blob;
  }
}

/**
 * Checks if a Blob actually begins with the GZIP magic bytes: 0x1F, 0x8B.
 */
async function hasGzipMagicBytes(blob: Blob): Promise<boolean> {
  if (!blob || blob.size < 2) return false;
  try {
    const head = await blob.slice(0, 2).arrayBuffer();
    const bytes = new Uint8Array(head);
    return bytes[0] === 0x1f && bytes[1] === 0x8b;
  } catch {
    return false;
  }
}

/**
 * Decompresses a Blob (if gzipped) or reads as UTF-8 text using DecompressionStream('gzip').
 */
export async function decompressBlob(blob: Blob): Promise<string> {
  const hasGzipHeader = await hasGzipMagicBytes(blob);
  const DS = (globalThis as any).DecompressionStream;

  if (hasGzipHeader) {
    if (!DS || typeof DS !== 'function') {
      throw new Error('This browser does not support gzip save decompression (DecompressionStream).');
    }

    try {
      const stream = blob.stream().pipeThrough(new DS('gzip'));
      const response = new Response(stream);
      return await response.text();
    } catch (primaryErr) {
      try {
        const buf = await blob.arrayBuffer();
        const stream = new Blob([buf]).stream().pipeThrough(new DS('gzip'));
        const response = new Response(stream);
        return await response.text();
      } catch (secondaryErr) {
        console.warn("DecompressionStream error on gzipped save:", primaryErr, secondaryErr);
        throw new Error('Could not decompress gzip save file.');
      }
    }
  }

  // Not gzipped (including files where Safari already auto-decompressed .json.gz on download)
  return await readBlobAsText(blob);
}
