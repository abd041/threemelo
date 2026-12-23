import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { zlibSync, zipSync } from 'three/addons/libs/fflate.module.js';
import {
  parseMesh, parseGcodeMetadata, parseBgcode, parseFile, solidWeight,
  estimateShellInfillWeight, weightFromLengthMm,
} from '../lib/print-cost/import.ts';
import { crc32, BGCODE_MAGIC, BGCODE_BLOCK, BGCODE_COMPRESSION } from '../lib/print-cost/bgcode.ts';
import { cubeBinary, cubeAscii } from './fixtures/print-cost/geometry.mjs';
import { readMetadata } from '../lib/gcode/metadata.mjs';

const fixture = n => fs.readFileSync(new URL('./fixtures/print-cost/' + n + '.gcode', import.meta.url), 'utf8');
const buffer = s => new TextEncoder().encode(s).buffer;

/** Helper to construct spec-compliant Prusa libbgcode v1 binary buffers for testing. */
function buildBgcode(blocks, { version = 1, checksumType = 1, magic = BGCODE_MAGIC } = {}) {
  const parts = [];
  const header = new Uint8Array(10);
  const hv = new DataView(header.buffer);
  hv.setUint32(0, magic, true);
  hv.setUint32(4, version, true);
  hv.setUint16(8, checksumType, true);
  parts.push(header);

  for (const b of blocks) {
    const raw = typeof b.data === 'string' ? new TextEncoder().encode(b.data) : b.data;
    const comp = b.compression ?? BGCODE_COMPRESSION.None;
    const payload = comp === BGCODE_COMPRESSION.Deflate ? zlibSync(raw) : (b.rawPayload ?? raw);
    const hdrSize = comp === 0 ? 8 : 12;
    const paramSize = b.type === BGCODE_BLOCK.Thumbnail ? 6 : 2;
    const blk = new Uint8Array(hdrSize + paramSize + payload.byteLength + (checksumType === 1 ? 4 : 0));
    const v = new DataView(blk.buffer);
    v.setUint16(0, b.type, true);
    v.setUint16(2, comp, true);
    v.setUint32(4, b.uncompressedOverride ?? raw.byteLength, true);
    if (comp !== 0) v.setUint32(8, payload.byteLength, true);
    if (b.type === BGCODE_BLOCK.Thumbnail) {
      v.setUint16(hdrSize, 0, true);
      v.setUint16(hdrSize + 2, 16, true);
      v.setUint16(hdrSize + 4, 16, true);
    } else {
      v.setUint16(hdrSize, b.encoding ?? 0, true);
    }
    blk.set(payload, hdrSize + paramSize);
    if (checksumType === 1) {
      const c = b.badCrc ? 0xDEADBEEF : crc32(blk, 0, hdrSize + paramSize + payload.byteLength);
      v.setUint32(hdrSize + paramSize + payload.byteLength, c, true);
    }
    parts.push(blk);
  }
  const total = parts.reduce((a, p) => a + p.byteLength, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.byteLength; }
  return out.buffer;
}

test('known-volume binary and ASCII cube; dimensions, surface area, solid and shell+infill bounds', () => {
  for (const b of [cubeBinary(), buffer(cubeAscii())]) {
    const m = parseMesh(b);
    assert.equal(m.volume, 1000);
    assert.equal(m.area, 600);
    assert.deepEqual(m.dimensions, [10, 10, 10]);
    assert.equal(m.triangles, 12);
    assert.equal(solidWeight(m.volume, 'mm', 1.24), 1.24);
    const est = estimateShellInfillWeight(m.volume, m.area, 'mm', 1.24, {
      wallCount: 2, lineWidthMm: 0.4, layerHeightMm: 0.2, topBottomLayers: 4, infillPercent: 15,
    });
    assert.ok(est.lowGrams > 0 && est.lowGrams <= est.midGrams && est.midGrams <= est.highGrams && est.highGrams <= est.solidGrams);
    const solidEst = estimateShellInfillWeight(m.volume, m.area, 'mm', 1.24, {
      wallCount: 2, lineWidthMm: 0.4, layerHeightMm: 0.2, topBottomLayers: 4, infillPercent: 100,
    });
    assert.equal(solidEst.midGrams, solidEst.solidGrams);
  }
  assert.equal(solidWeight(1, 'in', 1), 16.387064);
  assert.equal(solidWeight(1, 'cm', 1.24, 0.5), 0.62);
});

test('invalid, truncated, empty and nonfinite STL rejected', () => {
  const b = cubeBinary(), v = new DataView(b);
  v.setFloat32(96, Infinity, true);
  for (const bad of [b, new ArrayBuffer(0), cubeBinary().slice(0, 680), buffer('solid broken'), buffer(cubeAscii().replace('vertex 0 0 0', 'vertex NaN 0 0'))]) {
    assert.throws(() => parseMesh(bad));
  }
});

test('open and degenerate geometry withholds volume', () => {
  const b = cubeBinary(), v = new DataView(b);
  for (let j = 0; j < 9; j++) v.setFloat32(96 + j * 4, 0, true);
  assert.throws(() => parseMesh(b));
  const open = cubeBinary().slice(0, 634);
  new DataView(open).setUint32(80, 11, true);
  assert.throws(() => parseMesh(open));
});

test('file and triangle limits, unsupported extensions', () => {
  assert.throws(() => parseFile(new ArrayBuffer(50 * 1024 * 1024 + 1), 'stl'));
  assert.throws(() => parseFile(buffer('x'), 'zip'));
  const b = new ArrayBuffer(84 + 100001 * 50);
  new DataView(b).setUint32(80, 100001, true);
  assert.throws(() => parseMesh(b));
});

test('Prusa metadata and normal-mode preference', () => {
  const r = parseGcodeMetadata(fixture('prusa'));
  assert.equal(r.slicer, 'PrusaSlicer');
  assert.equal(r.seconds, 18000);
  assert.equal(r.timeConfidence, 'high');
  assert.equal(r.filaments[0].grams, 100);
  assert.equal(r.filaments[0].density, 1.24);
  assert.equal(r.filaments[0].material, 'PLA');
});

test('P0 regression: multi-extruder array is never overwritten by aggregate total; model-only time never overwrites total time', () => {
  const text = [
    '; generated by OrcaSlicer',
    '; total estimated time: 2h 15m',
    '; model printing time: 1h 55m',
    '; filament used [g] = 12.5, 4.2',
    '; total filament weight [g] : 16.7',
    '; filament_type = PLA;PETG',
    'G90',
  ].join('\n');
  const r = parseGcodeMetadata(text);
  assert.equal(r.seconds, 8100, 'Full job duration must not be overwritten by model-only time');
  assert.equal(r.timeConfidence, 'high');
  assert.deepEqual(r.filaments.map(f => f.grams), [12.5, 4.2]);
  assert.deepEqual(r.filaments.map(f => f.material), ['PLA', 'PETG']);

  // Model-only file is accepted with explicit medium confidence + warning
  const modelOnly = parseGcodeMetadata('; model printing time: 1h 10m\n; filament used [g] = 20\nG90');
  assert.equal(modelOnly.seconds, 4200);
  assert.equal(modelOnly.timeConfidence, 'medium');
  assert.ok(modelOnly.warnings.some(w => /model printing time/i.test(w)));

  // Conflicting total vs per-extruder warns while keeping per-extruder values
  const conflict = parseGcodeMetadata('; filament used [g] = 10, 5\n; total filament weight [g] : 25\nG90');
  assert.deepEqual(conflict.filaments.map(f => f.grams), [10, 5]);
  assert.ok(conflict.warnings.some(w => /differs from aggregate total/i.test(w)));
});

test('G-code Viewer transfer preserves normal mode and recognizes Bambu total time', () => {
  const s = { reportedSeconds: null };
  readMetadata('estimated printing time (normal mode) = 5h', s);
  readMetadata('estimated printing time (silent mode) = 6h', s);
  assert.equal(s.reportedSeconds, 18000);
  readMetadata('model printing time: 1h; total estimated time: 1h 5m', s);
  assert.equal(s.reportedSeconds, 3900);
});

test('Cura meters and seconds; missing density does not invent mass; editable length converter works', () => {
  const r = parseGcodeMetadata(fixture('cura'));
  assert.equal(r.slicer, 'Cura');
  assert.equal(r.seconds, 18000);
  assert.equal(r.filaments[0].lengthMm, 33532);
  assert.equal(r.filaments[0].grams, undefined);
  assert.ok(r.warnings.length);
  const derived = weightFromLengthMm(r.filaments[0].lengthMm, 1.75, 1.24);
  assert.ok(Math.abs(derived - 100.01) < 0.05);
});

test('Orca total duration and separate extruders never double-count total grams', () => {
  const r = parseGcodeMetadata(fixture('orca'));
  assert.equal(r.seconds, 5130);
  assert.deepEqual(r.filaments.map(f => f.grams), [3, 6]);
  assert.deepEqual(r.filaments.map(f => f.material), ['PLA', 'PETG']);
});

test('Bambu colon-delimited per-filament mass and total duration', () => {
  const r = parseGcodeMetadata(fixture('bambu'));
  assert.equal(r.seconds, 7650);
  assert.deepEqual(r.filaments.map(f => f.grams), [12.5, 5.25]);
});

test('Prusa libbgcode v1: Deflate metadata, CRC32 verification, skipped Heatshrink GCode & Thumbnail', () => {
  const buf = buildBgcode([
    { type: BGCODE_BLOCK.FileMetadata, compression: BGCODE_COMPRESSION.None, data: 'Producer=PrusaSlicer 2.8.0\n' },
    { type: BGCODE_BLOCK.PrinterMetadata, compression: BGCODE_COMPRESSION.Deflate, data: 'printer_model=MK4S\nfilament_diameter=1.75,1.75\n' },
    { type: BGCODE_BLOCK.Thumbnail, compression: BGCODE_COMPRESSION.None, data: new Uint8Array([0x89, 0x50, 0x4E, 0x47]) },
    { type: BGCODE_BLOCK.PrintMetadata, compression: BGCODE_COMPRESSION.Deflate, data: 'estimated printing time (normal mode)=3h 20m 0s\nfilament used [g]=28.4, 9.6\nfilament_type=PLA;PETG\n' },
    { type: BGCODE_BLOCK.GCode, compression: BGCODE_COMPRESSION.Heatshrink11_4, encoding: 1, data: new Uint8Array([1, 2, 3, 4, 5, 6]) },
  ], { checksumType: 1 });

  const parsed = parseFile(buf, 'bgcode');
  assert.equal(parsed.kind, 'gcode');
  assert.equal(parsed.format, 'bgcode');
  assert.equal(parsed.checksumVerified, true);
  assert.equal(parsed.slicer, 'PrusaSlicer 2.8.0');
  assert.equal(parsed.seconds, 12000);
  assert.deepEqual(parsed.filaments.map(f => f.grams), [28.4, 9.6]);
  assert.deepEqual(parsed.filaments.map(f => f.material), ['PLA', 'PETG']);

  // Checksum=0 (no checksum) also works
  const noCrc = buildBgcode([
    { type: BGCODE_BLOCK.PrintMetadata, compression: BGCODE_COMPRESSION.None, data: 'estimated printing time (normal mode)=1h\nfilament used [g]=15\n' },
  ], { checksumType: 0 });
  const r2 = parseBgcode(noCrc);
  assert.equal(r2.checksumVerified, false);
  assert.equal(r2.seconds, 3600);
  assert.equal(r2.filaments[0].grams, 15);
});

test('BGCODE security & corruption rejection: bad CRC32, unsupported version, Heatshrink metadata, bad magic', () => {
  const badCrc = buildBgcode([
    { type: BGCODE_BLOCK.PrintMetadata, data: 'filament used [g]=10\n', badCrc: true },
  ], { checksumType: 1 });
  assert.throws(() => parseBgcode(badCrc), /CRC32/);

  const badVer = buildBgcode([{ type: BGCODE_BLOCK.PrintMetadata, data: 'filament used [g]=10\n' }], { version: 2 });
  assert.throws(() => parseBgcode(badVer), /version 2/);

  // Forged uncompressedSize in BGCODE block header (declares 64 bytes, real zlib stream expands to 200 KB)
  const forgedPayload = new TextEncoder().encode('filament used [g]=10\n' + ' '.repeat(200 * 1024));
  const forgedBg = buildBgcode([
    { type: BGCODE_BLOCK.PrintMetadata, compression: BGCODE_COMPRESSION.Deflate, data: forgedPayload, uncompressedOverride: 64 },
  ], { checksumType: 1 });
  assert.throws(() => parseBgcode(forgedBg), /exceeded|mismatch/i);

  const heatshrinkMeta = buildBgcode([
    { type: BGCODE_BLOCK.PrintMetadata, compression: BGCODE_COMPRESSION.Heatshrink11_4, data: 'filament used [g]=10\n' },
  ], { checksumType: 0 });
  assert.throws(() => parseBgcode(heatshrinkMeta), /Heatshrink/);

  assert.throws(() => parseBgcode(buffer('NOT_BGCODE_HEADER')), /GCDE/);
});

test('sliced 3MF: multi-plate & multi-color Bambu/Orca XML without double-counting header vs plate totals', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <header>
    <header_item key="X-BBL-Client-Type" value="BambuStudio"/>
    <metadata key="prediction" value="12600"/>
    <metadata key="weight" value="78.5"/>
  </header>
  <plate>
    <metadata key="index" value="1"/>
    <metadata key="name" value="Main Body"/>
    <metadata key="prediction" value="9000"/>
    <metadata key="weight" value="58.5"/>
    <filament id="1" type="PLA" color="#000000" used_m="14.0" used_g="42.0"/>
    <filament id="2" type="PETG" color="#FFFFFF" used_m="5.5" used_g="16.5"/>
  </plate>
  <plate>
    <metadata key="index" value="2"/>
    <metadata key="name" value="Lid"/>
    <metadata key="prediction" value="3600"/>
    <metadata key="weight" value="20.0"/>
    <filament id="1" type="PLA" color="#000000" used_m="6.7" used_g="20.0"/>
  </plate>
</config>`;
  const zipped = zipSync({ 'Metadata/slice_info.config': new TextEncoder().encode(xml) }, { level: 6 });
  const copy = new Uint8Array(zipped.byteLength);
  copy.set(zipped);

  const parsed = parseFile(copy.buffer, '3mf');
  assert.equal(parsed.kind, '3mf');
  assert.equal(parsed.slicer, 'Bambu Studio');
  assert.equal(parsed.plates.length, 2);
  assert.equal(parsed.plates[0].seconds, 9000);
  assert.deepEqual(parsed.plates[0].filaments.map(f => f.grams), [42, 16.5]);
  assert.equal(parsed.plates[1].seconds, 3600);
  assert.deepEqual(parsed.plates[1].filaments.map(f => f.grams), [20]);
});

test('3MF safety & honest unsliced rejection: geometry-only 3MF, XXE DOCTYPE, path traversal, ZIP bomb', () => {
  // 1. Geometry-only (unsliced) 3MF rejected clearly
  const unsliced = zipSync({ '3D/3dmodel.model': new TextEncoder().encode('<model></model>') });
  const uCopy = new Uint8Array(unsliced);
  assert.throws(() => parseFile(uCopy.buffer, '3mf'), /geometry-only \(unsliced\) 3MF/i);

  // 2. XXE / DOCTYPE rejected
  const xxeXml = '<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><config/>';
  const xxeZip = new Uint8Array(zipSync({ 'Metadata/slice_info.config': new TextEncoder().encode(xxeXml) }));
  assert.throws(() => parseFile(xxeZip.buffer, '3mf'), /DOCTYPE|ENTITY/i);

  // 3. Path traversal entry rejected
  const travZip = new Uint8Array(zipSync({ '../evil.txt': new TextEncoder().encode('nope') }));
  assert.throws(() => parseFile(travZip.buffer, '3mf'), /unsafe archive path/i);

  // 4. High compression-ratio ZIP bomb rejected BEFORE decompression
  const bombData = new Uint8Array(500 * 1024); // 500 KB of zeros compresses > 400x
  const bombZip = new Uint8Array(zipSync({ 'Metadata/slice_info.config': bombData }, { level: 9 }));
  assert.throws(() => parseFile(bombZip.buffer, '3mf'), /compression ratio|ZIP bomb/i);

  // 5. Forged-size ZIP bomb (forges uncompressedSize = 64 in CD while real Deflate payload expands to 200 KB)
  const forgedRaw = new Uint8Array(zipSync({ 'Metadata/slice_info.config': new Uint8Array(200 * 1024) }, { level: 9 }));
  const fv = new DataView(forgedRaw.buffer);
  for (let i = forgedRaw.byteLength - 22; i >= 0; i--) {
    if (fv.getUint32(i, true) === 0x06054B50) {
      const cdOff = fv.getUint32(i + 16, true);
      fv.setUint32(cdOff + 24, 64, true); // Forge CD uncompressedSize = 64 to bypass preflight ratio check
      break;
    }
  }
  assert.throws(() => parseFile(forgedRaw.buffer, '3mf'), /safety limit|forged header|mismatch/i);

  // 6. Duplicate case-insensitive archive entries rejected
  const dupZip = new Uint8Array(zipSync({
    'Metadata/slice_info.config': new TextEncoder().encode('<config/>'),
    'metadata/slice_info.config': new TextEncoder().encode('<config/>'),
  }));
  assert.throws(() => parseFile(dupZip.buffer, '3mf'), /duplicate archive entry/i);

  // 7. PrusaSlicer embedded Metadata/plate_1.gcode sliced 3MF works independently of Bambu/Orca XML
  const prusa3mf = new Uint8Array(zipSync({
    'Metadata/plate_1.gcode': new TextEncoder().encode(fixture('prusa')),
  }));
  const prusaParsed = parseFile(prusa3mf.buffer, '3mf');
  assert.equal(prusaParsed.kind, '3mf');
  assert.equal(prusaParsed.slicer, 'PrusaSlicer');
  assert.equal(prusaParsed.plates.length, 1);
  assert.equal(prusaParsed.plates[0].seconds, 18000);
  assert.equal(prusaParsed.plates[0].filaments[0].grams, 100);
});

test('length diameter and density estimate; explicit grams take precedence', () => {
  const text = '; filament used [mm] = 1000\n; filament_density = 1.24\n; filament_diameter = 1.75\nG90';
  const r = parseGcodeMetadata(text);
  assert.ok(Math.abs(r.filaments[0].grams - Math.PI * (1.75 / 2) ** 2 * 1.24) < 1e-9);
  assert.match(r.filaments[0].source, /Calculated/);
  assert.equal(parseGcodeMetadata(text + '\n; filament used [g] = 8').filaments[0].grams, 8);
});

test('volume and density conversion with no diameter; no broadcasting one density', () => {
  const r = parseGcodeMetadata('; filament used [cm3] = 10,20\n; filament_density = 1.24\nG90');
  assert.equal(r.filaments[0].grams, 12.4);
  assert.equal(r.filaments[1].grams, undefined);
});

test('missing fields remain undefined; malformed, empty and binary metadata', () => {
  assert.equal(parseGcodeMetadata(fixture('missing-time')).seconds, undefined);
  assert.equal(parseGcodeMetadata(fixture('missing-material')).filaments.length, 0);
  const r = parseGcodeMetadata(fixture('malformed'));
  assert.equal(r.seconds, undefined);
  assert.equal(r.filaments.length, 0);
  assert.ok(r.warnings.length >= 3);
  for (const t of ['', '\x00GCDE', 'Not a print file']) assert.throws(() => parseGcodeMetadata(t));
});

test('malformed lists, negative times and excessive metadata cannot yield partial plausible mass', () => {
  for (const bad of ['1,', '1,garbage', 'Infinity', '-10', '1e200', Array(17).fill('1').join(',')]) {
    assert.equal(parseGcodeMetadata('; filament used [g] = ' + bad + '\nG90').filaments.length, 0);
  }
  assert.equal(parseGcodeMetadata(';TIME:-5\nG90').seconds, undefined);
});
