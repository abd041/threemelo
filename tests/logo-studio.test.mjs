import test from 'node:test';
import assert from 'node:assert/strict';
import {Shape, Path} from 'three';
import {defaults, bounded, validateConfig, serialize, parseProject, history, commit, undo, redo, exportSize, filename} from '../lib/logo/config.ts';
import {templates, materials, lights} from '../lib/logo/presets.ts';
import {normalization, buildLogo, geometryKey} from '../lib/logo/geometry.mjs';
import {traceRaster} from '../lib/logo/trace.mjs';
import {encodeGIF} from '../lib/logo/gif.mjs';
import {buildDataLayerEvent} from '../lib/analytics.mjs';
import {toolRegistry} from '../lib/catalog.mjs';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

test('logo project round-trip retains local artwork and rejects unsafe or malformed imports', () => {
  assert.deepEqual(parseProject(serialize(defaults)), defaults);
  for (const patch of [{depth: NaN}, {depth: 500}, {rotationX: Infinity}, {bevelSegments: 2.5}, {front: 'red'}, {svg: '<svg><script/></svg>'}, {hiddenShapes: [-1]}, {shapeColors: {'__proto__': null, '0': 'url(https://x)'}}, {text: 'x'.repeat(81)}, {mode: 'unknown'}]) assert.throws(() => validateConfig({...defaults, ...patch}));
  assert.throws(() => parseProject('{"version":2,"kind":"threemelo-logo"}'));
  assert.throws(() => parseProject('x'.repeat(600001)));
  assert.throws(() => validateConfig({...defaults, unexpected: 1}));
  assert.equal(bounded('depth', 999), 1.5); assert.equal(bounded('depth', NaN), defaults.depth); assert.equal(bounded('bevelSegments', 3.7), 4);
});
test('logo history preserves source, branches correctly, and is memory bounded', () => {
  let h = history(defaults); const next = {...defaults, text: 'SECOND', mode: 'text'};
  h = commit(h, next); assert.equal(undo(h).present.text, defaults.text); assert.equal(redo(undo(h)).present.text, 'SECOND');
  assert.equal(commit(undo(h), {...defaults, text: 'BRANCH'}).future.length, 0);
  assert.equal(commit(h, {...next}), h);
  for (let i = 0; i < 100; i++) h = commit(h, {...next, text: String(i)});
  assert.equal(h.past.length, 30);
});
test('logo exports validate dimensions and use non-sensitive filenames', () => {
  assert.deepEqual(exportSize(4096, 4096), {width: 4096, height: 4096});
  for (const pair of [[0, 512], [4097, 2], [NaN, 512], [512.5, 512]]) assert.throws(() => exportSize(...pair));
  assert.throws(() => exportSize(4096, 4096, 2048));
  assert.equal(filename('png', 512, 320), 'threemelo-logo-512x320.png'); assert.equal(filename('stl'), 'threemelo-logo.stl'); assert.throws(() => filename('../html'));
});
test('all logo presets are unique, real, and pass configuration validation', () => {
  assert.ok(templates.length >= 12); assert.ok(materials.length >= 15); assert.equal(lights.length, 9);
  assert.equal(new Set(templates.map(t => t.svg)).size, templates.length);
  for (const t of templates) validateConfig({...defaults, svg: t.svg, template: t.id});
  for (const m of materials) validateConfig({...defaults, ...m.settings, material: m.id});
  for (const l of lights) validateConfig({...defaults, ...l.settings, lighting: l.id});
});
test('normalization preserves aspect ratio, ignores translation and rejects empty paths', () => {
  const s = new Shape(); s.moveTo(10, 20); s.lineTo(30, 20); s.lineTo(30, 30); s.lineTo(10, 30); s.closePath();
  const result = normalization([{shape: s}]); assert.equal(result.scale, .15); assert.deepEqual(result.center.toArray(), [20, 25]);
  assert.throws(() => normalization([{shape: new Shape()}]));
  assert.equal(geometryKey(defaults), geometryKey({...defaults, front: '#ffffff', key: 7}));
  assert.notEqual(geometryKey(defaults), geometryKey({...defaults, depth: .5}));
});
test('text creates finite extruded geometry for every local font, with separate cap and side groups', async () => {
  for (const font of ['helvetiker', 'helvetiker_bold', 'optimer', 'gentilis', 'mono']) {
    const result = await buildLogo({...defaults, mode: 'text', text: 'Melo O', secondary: 'STUDIO', font});
    assert.ok(result.triangles > 0 && result.triangles <= 250000);
    for (const part of result.parts) { assert.ok(part.geometry.attributes.position.array.every(Number.isFinite)); assert.ok(part.geometry.boundingBox.max.z > part.geometry.boundingBox.min.z); assert.ok(part.geometry.groups.some(g => g.materialIndex === 0)); assert.ok(part.geometry.groups.some(g => g.materialIndex === 1)); assert.ok(part.geometry.groups.some(g => g.materialIndex === 2)); part.geometry.dispose(); }
  }
  await assert.rejects(() => buildLogo({...defaults, mode: 'text', text: ''}), /brand name/);
  await assert.rejects(() => buildLogo({...defaults, mode: 'text', text: '😀'}), /support/);
});
function pixels(w, h, predicate) { const data = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const black = predicate(x, y); data.set([black ? 0 : 255, black ? 0 : 255, black ? 0 : 255, 255], (y * w + x) * 4); } return data; }
test('raster tracing preserves a donut hole and removes a tiny isolated island', () => {
  const data = pixels(20, 20, (x, y) => (x > 2 && x < 17 && y > 2 && y < 17 && !(x > 7 && x < 12 && y > 7 && y < 12)) || (x === 0 && y === 0));
  const traced = traceRaster(data, 20, 20, {noise: 2}); assert.equal(traced.contours, 2); assert.equal(traced.vertices, 8); assert.equal(traced.mask[0], 0); assert.match(traced.svg, /fill-rule="evenodd"/);
  assert.equal(traceRaster(pixels(4, 4, () => false), 4, 4, {invert: true}).contours, 1);
  assert.throws(() => traceRaster(pixels(4, 4, () => false), 4, 4), /No silhouette/);
  assert.throws(() => traceRaster(new Uint8ClampedArray(4), 1000, 1000), /exceeds/);
});
test('alpha tracing excludes invisible pixels regardless of RGB', () => {
  const data = pixels(10, 10, () => true); for (let i = 0; i < 100; i++) data[i * 4 + 3] = i % 10 > 2 && i % 10 < 7 && i > 20 && i < 70 ? 255 : 0;
  const result = traceRaster(data, 10, 10, {silhouette: true}); assert.equal(result.contours, 1); assert.equal(result.mask[0], 0); assert.equal(result.mask[44], 1);
});
test('GIF encoder writes GIF89a with bounded frame memory', async () => {
  const blob = encodeGIF([pixels(8, 8, x => x < 4), pixels(8, 8, x => x >= 4)], 8, 8);
  const bytes = new Uint8Array(await blob.arrayBuffer()); assert.equal(new TextDecoder().decode(bytes.slice(0, 6)), 'GIF89a'); assert.equal(bytes.at(-1), 0x3b); assert.equal(blob.type, 'image/gif');
  assert.throws(() => encodeGIF([], 1, 1)); assert.throws(() => encodeGIF([new Uint8Array(4)], 1000, 1000));
});
test('logo analytics drops artwork and registry links exist reciprocally', () => {
  const payload = buildDataLayerEvent('logo_file_uploaded', {tool: '3d-logo-generator', detail: 'svg', filename: 'private.svg', text: 'PRIVATE', svg: '<svg/>'});
  assert.deepEqual(payload, {event: 'logo_file_uploaded', tool: '3d-logo-generator', detail: 'svg'});
  const logo = toolRegistry.find(t => t.slug === '3d-logo-generator');
  for (const slug of logo.relatedSlugs) { const tool = toolRegistry.find(t => t.slug === slug); assert.ok(tool?.published); assert.ok(tool.relatedSlugs.includes(logo.slug), slug); }
});
test('local baked lighting has the exact expected half-float atlas and a matching fallback', () => {
  const raw = readFileSync(new URL('../public/environments/logo-studio.bin', import.meta.url)), compressed = readFileSync(new URL('../public/environments/logo-studio.bin.gz', import.meta.url));
  assert.equal(raw.length, 336 * 256 * 8); assert.deepEqual(gunzipSync(compressed), raw); assert.ok(compressed.length < 100000);
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength); let nonzero = 0;
  for (let i = 0; i < raw.length; i += 2) { const bits = view.getUint16(i, true); assert.notEqual((bits >> 10) & 31, 31, 'Atlas contains a non-finite half float'); if (bits) nonzero++; }
  assert.ok(nonzero > raw.length / 8);
});
