/**
 * Browser Compression & Decompression Utilities
 *
 * Uses native CompressionStream / DecompressionStream when available, with a
 * built-in pure-JS RFC 1952/1951 gunzip fallback so gzipped save files
 * (.json.gz) import reliably across all desktop and mobile browsers (including
 * older iOS Safari / WebViews).
 */

export function supportsCompression(): boolean {
  return typeof (globalThis as any).CompressionStream !== 'undefined';
}

export function supportsDecompression(): boolean {
  return true;
}

/**
 * Reliably reads a Blob or Slice as an ArrayBuffer across all browsers/WebViews.
 */
async function readBlobAsArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    try {
      return await blob.arrayBuffer();
    } catch {}
  }
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file bytes'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to read file bytes'));
    reader.readAsArrayBuffer(blob);
  });
}

/**
 * Helper to reliably read a Blob as UTF-8 plain text across all browser environments.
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

function decodeUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    try {
      return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    } catch {}
  }
  let out = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    out += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return out;
}

function isGzipBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

/**
 * Checks if a Blob or File is gzip-compressed (by magic bytes or filename).
 */
export async function isGzipBlob(blob: Blob): Promise<boolean> {
  if (!blob || blob.size < 2) return false;

  if ((blob as any).name && typeof (blob as any).name === 'string') {
    const lowerName = (blob as any).name.toLowerCase();
    if (lowerName.endsWith('.gz') || lowerName.endsWith('.gzip')) {
      return true;
    }
  }

  try {
    const head = await readBlobAsArrayBuffer(blob.slice(0, 2));
    return isGzipBytes(new Uint8Array(head));
  } catch {
    return false;
  }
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

// ============================================================================
// Pure-JS RFC 1952 (GZIP) + RFC 1951 (DEFLATE) fallback decompressor
// ============================================================================

const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
const LEN_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31,
  35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258
];
const LEN_EXTRA = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2,
  3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0
];
const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
  257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577
];
const DIST_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
  7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13
];

interface HuffmanTable {
  counts: Int32Array;
  symbols: Int32Array;
}

function buildHuffmanTable(lengths: Uint8Array, numSyms: number): HuffmanTable {
  const counts = new Int32Array(16);
  const offsets = new Int32Array(16);
  const symbols = new Int32Array(numSyms);

  for (let i = 0; i < numSyms; i++) {
    const len = lengths[i];
    if (len > 0 && len <= 15) counts[len]++;
  }

  let total = 0;
  for (let len = 1; len <= 15; len++) {
    offsets[len] = total;
    total += counts[len];
  }

  for (let sym = 0; sym < numSyms; sym++) {
    const len = lengths[sym];
    if (len > 0 && len <= 15) {
      symbols[offsets[len]++] = sym;
    }
  }

  return { counts, symbols };
}

const FIXED_LIT_LENGTHS = (() => {
  const arr = new Uint8Array(288);
  for (let i = 0; i <= 143; i++) arr[i] = 8;
  for (let i = 144; i <= 255; i++) arr[i] = 9;
  for (let i = 256; i <= 279; i++) arr[i] = 7;
  for (let i = 280; i <= 287; i++) arr[i] = 8;
  return arr;
})();
const FIXED_DIST_LENGTHS = new Uint8Array(32).fill(5);
const FIXED_LIT_TABLE = buildHuffmanTable(FIXED_LIT_LENGTHS, 288);
const FIXED_DIST_TABLE = buildHuffmanTable(FIXED_DIST_LENGTHS, 32);

export function gunzipBytes(input: Uint8Array): Uint8Array {
  let pos = 0;
  let out = new Uint8Array(Math.max(4096, input.length * 3));
  let outLen = 0;

  const ensureCapacity = (extra: number) => {
    const needed = outLen + extra;
    if (needed <= out.length) return;
    let newSize = out.length;
    while (newSize < needed) newSize *= 2;
    const next = new Uint8Array(newSize);
    next.set(out.subarray(0, outLen));
    out = next;
  };

  while (pos + 10 <= input.length && input[pos] === 0x1f && input[pos + 1] === 0x8b) {
    if (input[pos + 2] !== 8) {
      throw new Error('Unsupported gzip compression method');
    }
    const flg = input[pos + 3];
    pos += 10;

    if (flg & 4) {
      if (pos + 2 > input.length) throw new Error('Truncated gzip header (FEXTRA)');
      const xlen = input[pos] | (input[pos + 1] << 8);
      pos += 2 + xlen;
    }
    if (flg & 8) {
      while (pos < input.length && input[pos] !== 0) pos++;
      pos++;
    }
    if (flg & 16) {
      while (pos < input.length && input[pos] !== 0) pos++;
      pos++;
    }
    if (flg & 2) {
      pos += 2;
    }
    if (pos > input.length) throw new Error('Truncated gzip header');

    let bitBuf = 0;
    let bitCount = 0;

    const readBits = (n: number): number => {
      while (bitCount < n) {
        if (pos >= input.length) throw new Error('Unexpected end of gzip stream');
        bitBuf |= input[pos++] << bitCount;
        bitCount += 8;
      }
      const val = bitBuf & ((1 << n) - 1);
      bitBuf >>>= n;
      bitCount -= n;
      return val;
    };

    const alignByte = () => {
      const discard = bitCount & 7;
      if (discard > 0) {
        bitBuf >>>= discard;
        bitCount -= discard;
      }
    };

    const decodeSymbol = (table: HuffmanTable): number => {
      let code = 0;
      let first = 0;
      let index = 0;
      for (let len = 1; len <= 15; len++) {
        code |= readBits(1);
        const count = table.counts[len];
        if (code - count < first) {
          return table.symbols[index + (code - first)];
        }
        index += count;
        first += count;
        first <<= 1;
        code <<= 1;
      }
      throw new Error('Invalid Huffman code in gzip stream');
    };

    let bfinal = 0;
    while (!bfinal) {
      bfinal = readBits(1);
      const btype = readBits(2);

      if (btype === 0) {
        alignByte();
        if (pos + 4 > input.length) throw new Error('Truncated stored block');
        const len = input[pos] | (input[pos + 1] << 8);
        const nlen = input[pos + 2] | (input[pos + 3] << 8);
        pos += 4;
        if ((len ^ 0xffff) !== nlen) throw new Error('Corrupt stored block length');
        if (pos + len > input.length) throw new Error('Truncated stored block payload');
        ensureCapacity(len);
        out.set(input.subarray(pos, pos + len), outLen);
        outLen += len;
        pos += len;
      } else if (btype === 1 || btype === 2) {
        let litTable: HuffmanTable;
        let distTable: HuffmanTable;

        if (btype === 1) {
          litTable = FIXED_LIT_TABLE;
          distTable = FIXED_DIST_TABLE;
        } else {
          const hlit = readBits(5) + 257;
          const hdist = readBits(5) + 1;
          const hclen = readBits(4) + 4;
          const clLengths = new Uint8Array(19);
          for (let i = 0; i < hclen; i++) {
            clLengths[CL_ORDER[i]] = readBits(3);
          }
          const clTable = buildHuffmanTable(clLengths, 19);

          const totalLengths = hlit + hdist;
          const lengths = new Uint8Array(totalLengths);
          let idx = 0;
          while (idx < totalLengths) {
            const sym = decodeSymbol(clTable);
            if (sym < 16) {
              lengths[idx++] = sym;
            } else if (sym === 16) {
              if (idx === 0) throw new Error('Invalid repeat code in gzip header');
              const rep = 3 + readBits(2);
              const val = lengths[idx - 1];
              for (let r = 0; r < rep && idx < totalLengths; r++) lengths[idx++] = val;
            } else if (sym === 17) {
              const rep = 3 + readBits(3);
              for (let r = 0; r < rep && idx < totalLengths; r++) lengths[idx++] = 0;
            } else if (sym === 18) {
              const rep = 11 + readBits(7);
              for (let r = 0; r < rep && idx < totalLengths; r++) lengths[idx++] = 0;
            }
          }

          litTable = buildHuffmanTable(lengths.subarray(0, hlit), hlit);
          distTable = buildHuffmanTable(lengths.subarray(hlit, totalLengths), hdist);
        }

        while (true) {
          const sym = decodeSymbol(litTable);
          if (sym < 256) {
            ensureCapacity(1);
            out[outLen++] = sym;
          } else if (sym === 256) {
            break;
          } else {
            const lenIdx = sym - 257;
            if (lenIdx < 0 || lenIdx >= LEN_BASE.length) {
              throw new Error('Invalid length symbol in gzip stream');
            }
            const length = LEN_BASE[lenIdx] + readBits(LEN_EXTRA[lenIdx]);
            const distSym = decodeSymbol(distTable);
            if (distSym < 0 || distSym >= DIST_BASE.length) {
              throw new Error('Invalid distance symbol in gzip stream');
            }
            const distance = DIST_BASE[distSym] + readBits(DIST_EXTRA[distSym]);
            if (distance <= 0 || distance > outLen) {
              throw new Error('Invalid back-reference distance in gzip stream');
            }
            ensureCapacity(length);
            for (let i = 0; i < length; i++) {
              out[outLen] = out[outLen - distance];
              outLen++;
            }
          }
        }
      } else {
        throw new Error('Invalid deflate block type in gzip stream');
      }
    }

    // Consume 8-byte gzip trailer (CRC32 + ISIZE) if present before checking for concatenated member
    alignByte();
    if (pos + 8 <= input.length) {
      pos += 8;
    } else {
      break;
    }
  }

  return out.subarray(0, outLen);
}

async function gunzipBytesWithNativeFallback(bytes: Uint8Array): Promise<Uint8Array> {
  const DS = (globalThis as any).DecompressionStream;
  if (DS && typeof DS === 'function') {
    try {
      const exactCopy = new Uint8Array(bytes.byteLength);
      exactCopy.set(bytes);
      const stream = new Blob([exactCopy.buffer]).stream().pipeThrough(new DS('gzip'));
      const response = new Response(stream);
      const outBuf = await response.arrayBuffer();
      const outBytes = new Uint8Array(outBuf);
      if (outBytes.length > 0) {
        return outBytes;
      }
    } catch (nativeErr) {
      console.warn('DecompressionStream failed, falling back to pure-JS gunzip:', nativeErr);
    }
  }
  return gunzipBytes(bytes);
}

/**
 * Decompresses a Blob (if gzipped, including double-gzipped files) or reads as UTF-8 text.
 */
export async function decompressBlob(blob: Blob): Promise<string> {
  try {
    const rawBuffer = await readBlobAsArrayBuffer(blob);
    let bytes = new Uint8Array(rawBuffer);

    if (isGzipBytes(bytes)) {
      for (let pass = 0; pass < 2 && isGzipBytes(bytes); pass++) {
        bytes = await gunzipBytesWithNativeFallback(bytes);
      }
      return decodeUtf8(bytes);
    }

    return decodeUtf8(bytes);
  } catch (err) {
    // Fallback: if binary path didn't detect gzip, try reading directly as text
    try {
      const hasHeader = await isGzipBlob(blob);
      if (!hasHeader) {
        return await readBlobAsText(blob);
      }
    } catch {}
    console.warn("Save decompression failed:", err);
    throw new Error(err instanceof Error ? err.message : 'Could not decompress save file.');
  }
}

