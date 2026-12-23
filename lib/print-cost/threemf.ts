import { Inflate } from 'three/addons/libs/fflate.module.js';
import { DOMParser, type Element as XmlElement } from '@xmldom/xmldom';
import type { FilamentImport } from './import.ts';

export const THREEMF_MAX_COMPRESSED_BYTES = 50 * 1024 * 1024;
export const THREEMF_MAX_TOTAL_UNCOMPRESSED = 100 * 1024 * 1024;
export const THREEMF_MAX_ENTRY_UNCOMPRESSED = 16 * 1024 * 1024;
export const THREEMF_MAX_ENTRIES = 500;
export const THREEMF_MAX_RATIO = 100;

export type PlateImport = {
  index: number;
  label: string;
  seconds?: number;
  totalGrams?: number;
  filaments: FilamentImport[];
};

export type ThreeMfImport = {
  kind: '3mf';
  slicer: string;
  plates: PlateImport[];
  warnings: string[];
};

type ZipEntry = {
  name: string;
  method: number;
  flags: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
};

const validNum = (n: number, max: number, min = 0) => Number.isFinite(n) && n >= min && n <= max;

/**
 * Bounded ZIP central-directory preflight inspector.
 * Verifies archive integrity, entry count, uncompressed limits, path safety, and compression ratio
 * BEFORE decompressing any payload bytes.
 */
function inspectZip(buffer: ArrayBuffer): { bytes: Uint8Array; view: DataView; entries: ZipEntry[] } {
  if (!buffer.byteLength) throw Error('This 3MF file is empty.');
  if (buffer.byteLength > THREEMF_MAX_COMPRESSED_BYTES) throw Error('Choose a 3MF archive up to 50 MiB.');
  if (buffer.byteLength < 22) throw Error('Invalid or truncated 3MF archive.');

  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x04034B50) throw Error('Not a valid ZIP-based 3MF file.');

  // Locate End of Central Directory (EOCD) signature 0x06054B50 within the trailing 65557 bytes.
  const searchStart = Math.max(0, bytes.byteLength - 65557);
  let eocd = -1;
  for (let i = bytes.byteLength - 22; i >= searchStart; i--) {
    if (view.getUint32(i, true) === 0x06054B50) { eocd = i; break; }
  }
  if (eocd < 0) throw Error('Corrupted 3MF archive: missing ZIP directory.');

  const entryCount = view.getUint16(eocd + 10, true);
  const cdSize = view.getUint32(eocd + 12, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  if (entryCount === 0xFFFF || cdSize === 0xFFFFFFFF || cdOffset === 0xFFFFFFFF) {
    throw Error('ZIP64 archives exceed supported browser import limits.');
  }
  if (entryCount > THREEMF_MAX_ENTRIES) {
    throw Error(`3MF archive has too many entries (${entryCount}; maximum is ${THREEMF_MAX_ENTRIES}).`);
  }
  if (cdOffset + cdSize > eocd) throw Error('Corrupted 3MF archive: central directory out of bounds.');

  const decoder = new TextDecoder('utf-8', { fatal: false });
  const entries: ZipEntry[] = [];
  const seenNames = new Set<string>();
  let cursor = cdOffset;
  let totalUncompressed = 0;

  for (let i = 0; i < entryCount; i++) {
    if (cursor + 46 > cdOffset + cdSize) throw Error('Truncated ZIP central directory entry.');
    if (view.getUint32(cursor, true) !== 0x02014B50) throw Error('Corrupted ZIP central directory entry.');
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);
    const nameStart = cursor + 46;
    const next = nameStart + nameLen + extraLen + commentLen;
    if (next > cdOffset + cdSize) throw Error('Truncated ZIP filename metadata.');

    const name = decoder.decode(bytes.subarray(nameStart, nameStart + nameLen)).replace(/\\/g, '/');
    if (name.startsWith('/') || /(^|\/)\.\.(\/|$)/.test(name) || name.includes('\0')) {
      throw Error('Rejected unsafe archive path inside 3MF file.');
    }
    const lowerName = name.toLowerCase();
    if (seenNames.has(lowerName)) {
      throw Error(`Rejected duplicate archive entry (${name}) inside 3MF file.`);
    }
    seenNames.add(lowerName);
    if ((flags & 1) !== 0) throw Error('Encrypted 3MF archives are not supported.');

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > THREEMF_MAX_TOTAL_UNCOMPRESSED) {
      throw Error('Rejected oversized 3MF archive (uncompressed size exceeds 100 MiB safety limit).');
    }
    if (uncompressedSize > THREEMF_MAX_ENTRY_UNCOMPRESSED && /(?:slice_info|config|gcode)/i.test(name)) {
      throw Error('Metadata entry inside 3MF exceeds 16 MiB safety limit.');
    }
    if (compressedSize > 0 && uncompressedSize > 4096 && uncompressedSize / compressedSize > THREEMF_MAX_RATIO) {
      throw Error('Rejected 3MF archive with suspicious compression ratio (potential ZIP bomb).');
    }

    entries.push({ name, method, flags, compressedSize, uncompressedSize, localHeaderOffset });
    cursor = next;
  }

  return { bytes, view, entries };
}

function boundedRawInflate(raw: Uint8Array, maxBytes: number, entryName: string): Uint8Array {
  const chunks: Uint8Array[] = [];
  let total = 0;
  let overflow = false;
  const stream = new Inflate();
  stream.ondata = (chunk: Uint8Array) => {
    total += chunk.byteLength;
    if (total > maxBytes) {
      overflow = true;
      throw Error(`Decompressed entry ${entryName} exceeded ${maxBytes} byte safety limit (possible forged header size).`);
    }
    chunks.push(chunk.slice());
  };
  try {
    const step = 16384;
    for (let off = 0; off < raw.byteLength; off += step) {
      const end = Math.min(off + step, raw.byteLength);
      stream.push(raw.subarray(off, end), end >= raw.byteLength);
    }
  } catch (e) {
    if (overflow) throw e;
    throw Error(`Corrupted Deflate stream in ${entryName}.`);
  }
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const c of chunks) { out.set(c, cursor); cursor += c.byteLength; }
  return out;
}

function readZipEntryBytes(bytes: Uint8Array, view: DataView, entry: ZipEntry, maxBytes = THREEMF_MAX_ENTRY_UNCOMPRESSED): Uint8Array {
  if (entry.uncompressedSize > maxBytes) {
    throw Error(`3MF entry ${entry.name} exceeds ${Math.round(maxBytes / 1024 / 1024)} MiB safety limit.`);
  }
  const loc = entry.localHeaderOffset;
  if (loc + 30 > bytes.byteLength || view.getUint32(loc, true) !== 0x04034B50) {
    throw Error(`Corrupted local header for ${entry.name}.`);
  }
  const localMethod = view.getUint16(loc + 8, true);
  if (localMethod !== entry.method) {
    throw Error(`ZIP local/central compression method mismatch for ${entry.name}.`);
  }
  const nameLen = view.getUint16(loc + 26, true);
  const extraLen = view.getUint16(loc + 28, true);
  const localName = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(loc + 30, loc + 30 + nameLen))
    .replace(/\\/g, '/');
  if (localName !== entry.name) {
    throw Error(`ZIP local/central filename mismatch for ${entry.name}.`);
  }
  const dataStart = loc + 30 + nameLen + extraLen;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > bytes.byteLength) throw Error(`Truncated data for ${entry.name}.`);
  const raw = bytes.subarray(dataStart, dataEnd);

  if (entry.method === 0) {
    if (raw.byteLength !== entry.uncompressedSize) throw Error(`Stored size mismatch in ${entry.name}.`);
    return raw;
  }
  if (entry.method === 8) {
    // Enforce the tighter of maxBytes and declared uncompressedSize (when non-zero) mid-stream.
    const cap = entry.uncompressedSize > 0 ? Math.min(maxBytes, entry.uncompressedSize) : maxBytes;
    const out = boundedRawInflate(raw, cap, entry.name);
    if (entry.uncompressedSize > 0 && out.byteLength !== entry.uncompressedSize) {
      throw Error(`Decompressed size mismatch in ${entry.name}.`);
    }
    return out;
  }
  throw Error(`Unsupported ZIP compression method (${entry.method}) in ${entry.name}.`);
}

function parseSafeXml(xmlText: string) {
  if (!xmlText.trim()) throw Error('Empty slice_info.config XML.');
  if (/[\x00-\x08\x0e-\x1f]/.test(xmlText)) throw Error('Invalid control characters in 3MF XML metadata.');
  if (/<!\s*(?:DOCTYPE|ENTITY|ELEMENT|ATTLIST)\b/i.test(xmlText)) {
    throw Error('Rejected unsafe XML declaration (DOCTYPE/ENTITY) in 3MF archive.');
  }
  let parseFailed = false;
  const parser = new DOMParser({
    onError: (level) => { if (level === 'error' || level === 'fatalError') parseFailed = true; },
  });
  const doc = parser.parseFromString(xmlText, 'text/xml');
  if (parseFailed || !doc?.documentElement) throw Error('Malformed XML in Metadata/slice_info.config.');
  return doc;
}

function childElements(parent: XmlElement, tagName: string): XmlElement[] {
  const out: XmlElement[] = [];
  for (let i = 0; i < parent.childNodes.length; i++) {
    const n = parent.childNodes[i];
    if (n.nodeType === 1 && (n as XmlElement).tagName.toLowerCase() === tagName) out.push(n as XmlElement);
  }
  return out;
}

function parseSliceInfoXml(xmlText: string, defaultSlicer: string): { slicer: string; plates: PlateImport[]; warnings: string[] } {
  const doc = parseSafeXml(xmlText);
  const root = doc.documentElement;
  if (!root) throw Error('Empty XML root in Metadata/slice_info.config.');
  let slicer = defaultSlicer;
  const warnings: string[] = [];

  const headerEls = childElements(root, 'header');
  let headerSeconds: number | undefined;
  let headerWeight: number | undefined;
  for (const h of headerEls) {
    for (const item of childElements(h, 'header_item')) {
      const k = (item.getAttribute('key') || '').toLowerCase();
      const v = (item.getAttribute('value') || '').trim();
      if (k === 'x-bbl-client-type' && v) {
        if (/orca/i.test(v)) slicer = 'OrcaSlicer';
        else if (/bambu/i.test(v)) slicer = 'Bambu Studio';
        else slicer = v.slice(0, 60);
      }
      if (k === 'application' && v) {
        if (/orca/i.test(v)) slicer = 'OrcaSlicer';
        else if (/bambu/i.test(v)) slicer = 'Bambu Studio';
        else if (/prusa/i.test(v)) slicer = 'PrusaSlicer';
      }
    }
    for (const meta of childElements(h, 'metadata')) {
      const k = (meta.getAttribute('key') || '').toLowerCase();
      const v = Number((meta.getAttribute('value') || '').trim());
      if (k === 'prediction' && validNum(v, 360000000)) headerSeconds = v;
      if (k === 'weight' && validNum(v, 1e6)) headerWeight = v;
    }
  }

  const plateEls = childElements(root, 'plate');
  const plates: PlateImport[] = [];

  plateEls.forEach((plateEl, idx) => {
    let plateIndex = idx + 1;
    let plateName = '';
    let seconds: number | undefined;
    let weight: number | undefined;

    for (const meta of childElements(plateEl, 'metadata')) {
      const k = (meta.getAttribute('key') || '').toLowerCase();
      const raw = (meta.getAttribute('value') || '').trim();
      if (k === 'index') {
        const n = Number(raw);
        if (Number.isInteger(n) && n >= 1 && n <= 1000) plateIndex = n;
      } else if (k === 'name' && raw) {
        plateName = raw.slice(0, 80);
      } else if (k === 'prediction') {
        const n = Number(raw);
        if (validNum(n, 360000000)) seconds = n;
        else warnings.push(`Plate ${plateIndex}: ignored invalid prediction duration.`);
      } else if (k === 'weight') {
        const n = Number(raw);
        if (validNum(n, 1e6)) weight = n;
        else warnings.push(`Plate ${plateIndex}: ignored invalid weight value.`);
      }
    }

    const filaments: FilamentImport[] = [];
    const filamentEls = childElements(plateEl, 'filament').slice(0, 16);
    filamentEls.forEach((fEl, fIdx) => {
      const idAttr = Number(fEl.getAttribute('id') || fIdx + 1);
      const extruder = Number.isInteger(idAttr) && idAttr >= 1 && idAttr <= 16 ? idAttr : fIdx + 1;
      const type = (fEl.getAttribute('type') || '').trim().slice(0, 60) || undefined;
      const usedGAttr = fEl.getAttribute('used_g');
      const usedMAttr = fEl.getAttribute('used_m');
      const usedG = usedGAttr !== null && usedGAttr.trim() !== '' ? Number(usedGAttr) : undefined;
      const usedM = usedMAttr !== null && usedMAttr.trim() !== '' ? Number(usedMAttr) : undefined;

      const grams = usedG !== undefined && validNum(usedG, 1e6) ? usedG : undefined;
      const lengthMm = usedM !== undefined && validNum(usedM, 1e7) ? usedM * 1000 : undefined;
      if (usedG !== undefined && grams === undefined) {
        warnings.push(`Plate ${plateIndex} filament ${extruder}: out-of-range mass was ignored.`);
      }
      if (grams !== undefined || lengthMm !== undefined) {
        filaments.push({
          extruder,
          grams,
          lengthMm,
          material: type,
          source: grams !== undefined ? 'Sliced 3MF per-filament used_g' : 'Sliced 3MF per-filament length only',
        });
      }
    });

    // Use plate-level total weight only if per-filament grams were absent (never double-count!).
    if (!filaments.length && weight !== undefined && weight > 0) {
      filaments.push({
        extruder: 1,
        grams: weight,
        source: 'Sliced 3MF plate total weight',
      });
    } else if (filaments.length && weight !== undefined) {
      const sumG = filaments.reduce((a, f) => a + (f.grams ?? 0), 0);
      if (sumG > 0 && Math.abs(sumG - weight) > Math.max(0.5, weight * 0.05)) {
        warnings.push(`Plate ${plateIndex}: per-filament total (${sumG.toFixed(2)} g) differs from plate weight (${weight.toFixed(2)} g); per-filament breakdown was kept.`);
      }
    }

    // Inherit headerSeconds only when there is a single plate and the plate omitted its own prediction.
    if (seconds === undefined && plateEls.length === 1 && headerSeconds !== undefined) {
      seconds = headerSeconds;
    }
    if (!filaments.length && plateEls.length === 1 && headerWeight !== undefined && headerWeight > 0) {
      filaments.push({ extruder: 1, grams: headerWeight, source: 'Sliced 3MF header weight' });
    }

    plates.push({
      index: plateIndex,
      label: plateName ? `Plate ${plateIndex} — ${plateName}` : `Plate ${plateIndex}`,
      seconds,
      totalGrams: filaments.reduce((a, f) => a + (f.grams ?? 0), 0) || weight,
      filaments,
    });
  });

  // Fallback for single-plate sliced 3MF that only populated <header> metadata.
  if (!plates.length && (headerSeconds !== undefined || headerWeight !== undefined)) {
    plates.push({
      index: 1,
      label: 'Plate 1',
      seconds: headerSeconds,
      totalGrams: headerWeight,
      filaments: headerWeight !== undefined ? [{ extruder: 1, grams: headerWeight, source: 'Sliced 3MF header weight' }] : [],
    });
  }

  return { slicer, plates, warnings: [...new Set(warnings)] };
}

/**
 * Parses a sliced .3mf / .gcode.3mf archive (Bambu Studio, OrcaSlicer, PrusaSlicer).
 * Explicitly distinguishes sliced archives from geometry-only (unsliced) 3MF files.
 */
export function parseSlicedThreeMf(
  buffer: ArrayBuffer,
  gcodeParser: (text: string) => { slicer: string; seconds?: number; filaments: FilamentImport[]; warnings: string[] },
): ThreeMfImport {
  const { bytes, view, entries } = inspectZip(buffer);
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const byLower = new Map(entries.map(e => [e.name.toLowerCase(), e]));

  const sliceInfo = byLower.get('metadata/slice_info.config');
  if (sliceInfo) {
    const xmlBytes = readZipEntryBytes(bytes, view, sliceInfo);
    const xmlText = decoder.decode(xmlBytes);
    let defaultSlicer = 'Bambu Studio / OrcaSlicer 3MF';
    const settingsEntry = byLower.get('metadata/project_settings.config');
    if (settingsEntry && settingsEntry.uncompressedSize <= 2 * 1024 * 1024) {
      const cfg = decoder.decode(readZipEntryBytes(bytes, view, settingsEntry, 2 * 1024 * 1024));
      if (/OrcaSlicer/i.test(cfg)) defaultSlicer = 'OrcaSlicer';
      else if (/BambuStudio|Bambu Studio/i.test(cfg)) defaultSlicer = 'Bambu Studio';
    }
    const parsed = parseSliceInfoXml(xmlText, defaultSlicer);
    if (!parsed.plates.length || parsed.plates.every(p => p.seconds === undefined && !p.filaments.length)) {
      throw Error('This 3MF archive contains slice_info.config, but no sliced print time or filament consumption metadata was found. Slice the plate before exporting.');
    }
    return { kind: '3mf', ...parsed };
  }

  // Check for embedded sliced plate G-code (e.g., Metadata/plate_1.gcode or PrusaSlicer sliced 3MF)
  const gcodeEntries = entries
    .filter(e => /^metadata\/plate_\d+\.gcode$/i.test(e.name) || /^metadata\/.*\.gcode$/i.test(e.name))
    .slice(0, 8);

  if (gcodeEntries.length) {
    const plates: PlateImport[] = [];
    const warnings: string[] = [];
    let slicer = 'Sliced 3MF';
    gcodeEntries.forEach((entry, i) => {
      const text = decoder.decode(readZipEntryBytes(bytes, view, entry));
      const g = gcodeParser(text);
      if (g.slicer !== 'Compatible text G-code') slicer = g.slicer;
      const m = /plate_(\d+)/i.exec(entry.name);
      const plateIndex = m ? Number(m[1]) : i + 1;
      plates.push({
        index: plateIndex,
        label: `Plate ${plateIndex}`,
        seconds: g.seconds,
        totalGrams: g.filaments.reduce((a, f) => a + (f.grams ?? 0), 0) || undefined,
        filaments: g.filaments,
      });
      warnings.push(...g.warnings);
    });
    if (plates.some(p => p.seconds !== undefined || p.filaments.length)) {
      return { kind: '3mf', slicer, plates, warnings: [...new Set(warnings)] };
    }
  }

  // Distinguish geometry-only (unsliced) 3MF archives clearly and honestly.
  const hasModel = entries.some(e => /^3d\/.*\.model$/i.test(e.name));
  if (hasModel) {
    throw Error(
      'This is a geometry-only (unsliced) 3MF file — it does not contain sliced print time or filament consumption metadata. Slice your project first and export a sliced .gcode.3mf (Bambu Studio / OrcaSlicer), .bgcode (PrusaSlicer), or .gcode file.',
    );
  }

  throw Error('No recognized sliced 3MF metadata was found in this archive.');
}
