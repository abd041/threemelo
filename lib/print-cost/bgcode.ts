import { Inflate, Unzlib } from 'three/addons/libs/fflate.module.js';

export const BGCODE_MAGIC = 0x45444347; // 'GCDE' little-endian
export const BGCODE_MAX_BYTES = 50 * 1024 * 1024;
export const BGCODE_MAX_BLOCKS = 4096;
export const BGCODE_MAX_META_BLOCK_BYTES = 8 * 1024 * 1024;
export const BGCODE_MAX_TOTAL_META_BYTES = 16 * 1024 * 1024;
export const BGCODE_MAX_RATIO = 100;

export const BGCODE_BLOCK = {
  FileMetadata: 0,
  GCode: 1,
  SlicerMetadata: 2,
  PrinterMetadata: 3,
  PrintMetadata: 4,
  Thumbnail: 5,
} as const;

export const BGCODE_COMPRESSION = {
  None: 0,
  Deflate: 1,
  Heatshrink11_4: 2,
  Heatshrink12_4: 3,
} as const;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let c = 0xFFFFFFFF;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

export type BgcodeDecoded = {
  version: number;
  checksumType: 0 | 1;
  checksumVerified: boolean;
  blockCount: number;
  metadataText: string;
  producer?: string;
  warnings: string[];
};

/**
 * Bounded streaming Deflate/zlib decoder.
 * Enforces hard output byte caps mid-stream BEFORE allocating large buffers,
 * preventing forged-uncompressedSize decompression bombs.
 */
function decompressDeflate(payload: Uint8Array, expectedSize: number): Uint8Array {
  const cap = Math.min(expectedSize, BGCODE_MAX_META_BLOCK_BYTES);
  const isZlib = payload.length >= 2 && (payload[0] & 0x0F) === 8 && (((payload[0] << 8) | payload[1]) % 31 === 0);
  const chunks: Uint8Array[] = [];
  let total = 0;
  let overflow = false;

  const stream = isZlib ? new Unzlib() : new Inflate();
  stream.ondata = (chunk: Uint8Array) => {
    total += chunk.byteLength;
    if (total > cap) {
      overflow = true;
      throw Error(`BGCODE metadata block exceeded declared/safe limit (${cap} bytes).`);
    }
    chunks.push(chunk.slice());
  };

  try {
    const step = 16384;
    for (let off = 0; off < payload.byteLength; off += step) {
      const end = Math.min(off + step, payload.byteLength);
      stream.push(payload.subarray(off, end), end >= payload.byteLength);
    }
  } catch (e) {
    if (overflow) throw e;
    throw Error('Corrupted Deflate-compressed metadata block in BGCODE file.');
  }
  if (total !== expectedSize) {
    throw Error(`BGCODE metadata block size mismatch (expected ${expectedSize} bytes, decoded ${total}).`);
  }
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const c of chunks) { out.set(c, cursor); cursor += c.byteLength; }
  return out;
}

/**
 * Parses Prusa libbgcode v1 binary G-code container headers and INI metadata blocks.
 * Validates magic, version, block bounds, compression limits, and CRC32 checksums (when enabled).
 * Safely skips GCode and Thumbnail payload decompression.
 */
export function decodeBgcodeMetadata(buffer: ArrayBuffer): BgcodeDecoded {
  if (!buffer.byteLength) throw Error('This BGCODE file is empty.');
  if (buffer.byteLength > BGCODE_MAX_BYTES) throw Error('Choose a BGCODE file up to 50 MiB.');
  if (buffer.byteLength < 10) throw Error('Truncated BGCODE header.');

  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  if (magic !== BGCODE_MAGIC) throw Error('Not a valid Prusa BGCODE file (missing GCDE header).');
  const version = view.getUint32(4, true);
  if (version !== 1) throw Error(`Unsupported BGCODE version ${version}. Only libbgcode version 1 is supported.`);
  const checksumType = view.getUint16(8, true);
  if (checksumType !== 0 && checksumType !== 1) {
    throw Error(`Unsupported BGCODE checksum type ${checksumType}.`);
  }

  let offset = 10;
  let blockCount = 0;
  let totalMetaBytes = 0;
  const metaChunks: string[] = [];
  const warnings: string[] = [];
  let producer: string | undefined;
  const decoder = new TextDecoder('utf-8', { fatal: false });

  while (offset < bytes.byteLength) {
    blockCount++;
    if (blockCount > BGCODE_MAX_BLOCKS) throw Error('BGCODE archive exceeds maximum supported block count.');
    if (offset + 8 > bytes.byteLength) throw Error('Truncated BGCODE block header.');

    const blockStart = offset;
    const type = view.getUint16(offset, true);
    const compression = view.getUint16(offset + 2, true);
    const uncompressedSize = view.getUint32(offset + 4, true);
    offset += 8;

    let payloadSize = uncompressedSize;
    if (compression !== BGCODE_COMPRESSION.None) {
      if (offset + 4 > bytes.byteLength) throw Error('Truncated BGCODE compressed block header.');
      payloadSize = view.getUint32(offset, true);
      offset += 4;
    }

    if (compression > BGCODE_COMPRESSION.Heatshrink12_4) {
      throw Error(`Unsupported BGCODE compression algorithm (${compression}).`);
    }

    let paramSize: number;
    if (type === BGCODE_BLOCK.Thumbnail) paramSize = 6;
    else if (
      type === BGCODE_BLOCK.FileMetadata ||
      type === BGCODE_BLOCK.GCode ||
      type === BGCODE_BLOCK.SlicerMetadata ||
      type === BGCODE_BLOCK.PrinterMetadata ||
      type === BGCODE_BLOCK.PrintMetadata
    ) paramSize = 2;
    else throw Error(`Unsupported BGCODE block type (${type}).`);

    if (offset + paramSize > bytes.byteLength) throw Error('Truncated BGCODE block parameters.');
    const paramOffset = offset;
    offset += paramSize;

    const dataOffset = offset;
    const dataEnd = dataOffset + payloadSize;
    const checksumEnd = dataEnd + (checksumType === 1 ? 4 : 0);
    if (dataEnd < dataOffset || checksumEnd > bytes.byteLength) {
      throw Error('Truncated BGCODE block payload or checksum.');
    }

    if (checksumType === 1) {
      const expectedCrc = view.getUint32(dataEnd, true);
      const actualCrc = crc32(bytes, blockStart, dataEnd);
      if (actualCrc !== expectedCrc) {
        throw Error(`BGCODE CRC32 checksum mismatch in block ${blockCount} (type ${type}). File may be corrupted.`);
      }
    }

    const isMeta =
      type === BGCODE_BLOCK.FileMetadata ||
      type === BGCODE_BLOCK.SlicerMetadata ||
      type === BGCODE_BLOCK.PrinterMetadata ||
      type === BGCODE_BLOCK.PrintMetadata;

    if (isMeta) {
      const encoding = view.getUint16(paramOffset, true);
      if (encoding !== 0) {
        throw Error(`Unsupported BGCODE metadata encoding (${encoding}); only INI encoding (0) is supported.`);
      }
      if (uncompressedSize > BGCODE_MAX_META_BLOCK_BYTES) {
        throw Error('BGCODE metadata block exceeds 8 MiB safety limit.');
      }
      totalMetaBytes += uncompressedSize;
      if (totalMetaBytes > BGCODE_MAX_TOTAL_META_BYTES) {
        throw Error('Total BGCODE metadata exceeds 16 MiB safety limit.');
      }
      if (compression !== BGCODE_COMPRESSION.None && payloadSize > 0 && uncompressedSize > 4096 && uncompressedSize / payloadSize > BGCODE_MAX_RATIO) {
        throw Error('BGCODE metadata compression ratio exceeds safety threshold.');
      }

      let rawMeta: Uint8Array;
      const slice = bytes.subarray(dataOffset, dataEnd);
      if (compression === BGCODE_COMPRESSION.None) {
        rawMeta = slice;
      } else if (compression === BGCODE_COMPRESSION.Deflate) {
        rawMeta = decompressDeflate(slice, uncompressedSize);
      } else {
        throw Error(`BGCODE metadata block uses unsupported Heatshrink compression (${compression}). Export plain-text G-code or Deflate BGCODE.`);
      }

      const text = decoder.decode(rawMeta);
      if (/[\x00-\x08\x0e-\x1f]/.test(text)) {
        throw Error('Corrupted control bytes detected inside BGCODE metadata block.');
      }
      // Convert INI lines into comment-prefixed lines compatible with the slicer metadata parser.
      const lines = text.split(/\r?\n/);
      for (const rawLine of lines) {
        const trimmed = rawLine.trim();
        if (!trimmed) continue;
        if (type === BGCODE_BLOCK.FileMetadata && /^Producer\s*=/i.test(trimmed)) {
          producer = trimmed.split('=').slice(1).join('=').trim();
        }
        metaChunks.push(trimmed.startsWith(';') ? trimmed : `; ${trimmed}`);
      }
    }

    offset = checksumEnd;
  }

  if (!blockCount) throw Error('BGCODE file contains no blocks.');
  if (!metaChunks.length) {
    warnings.push('No readable metadata blocks were found in this BGCODE file.');
  }

  return {
    version,
    checksumType: checksumType as 0 | 1,
    checksumVerified: checksumType === 1,
    blockCount,
    metadataText: metaChunks.join('\n'),
    producer,
    warnings,
  };
}
