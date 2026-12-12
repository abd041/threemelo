import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { parseSTL, convertParsed, metrics, transform, normalIssues } from '../lib/stl-obj/geometry.ts';
import {
  defaults,
  factor,
  safeName,
  uniqueNames,
  preset,
  validate,
  MAX_BYTES,
} from '../lib/stl-obj/settings.ts';
import { readOBJ } from '../lib/stl-obj/reader.ts';
import { sampleFile } from '../lib/stl-obj/samples.ts';
import { sampleSTL } from '../lib/stl-volume.mjs';
import { zipImages } from '../lib/mug/zip.ts';
const cube = () => parseSTL(sampleSTL()),
  s = (x = {}) => ({ ...defaults(), ...x });
const ascii = (vertices = '0 0 0|1 0 0|0 1 0', normal = '0 0 1') =>
  'solid model\nfacet normal ' +
  normal +
  '\nouter loop\n' +
  vertices
    .split('|')
    .map((v) => 'vertex ' + v)
    .join('\n') +
  '\nendloop\nendfacet\nendsolid model\n';
const parse = (text) => parseSTL(new TextEncoder().encode(text).buffer);
const near = (a, b, e = 1e-10) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), a + ' ≈ ' + b);
test('studio cube: 12 triangles, 8 exact vertices, 600 area, 1000 qualified volume', () => {
  const p = cube(),
    m = metrics(p.positions, true);
  assert.equal(m.triangles, 12);
  assert.equal(m.unique, 8);
  assert.deepEqual(m.dimensions, [10, 10, 10]);
  assert.equal(m.area, 600);
  assert.equal(m.volume, 1000);
  assert.equal(m.closed, true);
});
test('studio scale 2 reference: 20 dimensions, 2400 area, 8000 volume', () => {
  const m = metrics(transform(cube().positions, s({ scale: 2 })), true);
  assert.deepEqual(m.dimensions, [20, 20, 20]);
  assert.equal(m.area, 2400);
  assert.equal(m.volume, 8000);
});
test('studio binary solid header structural detection', () => {
  const b = sampleSTL();
  new Uint8Array(b).set(new TextEncoder().encode('solid misleading'));
  assert.equal(parseSTL(b).format, 'Binary');
});
for (const [name, b] of [
  ['empty', new ArrayBuffer(0)],
  ['truncated', sampleSTL().slice(0, -1)],
  ['extra bytes', new ArrayBuffer(685)],
  ['short', new ArrayBuffer(4)],
])
  test('studio rejects ' + name, () => assert.throws(() => parseSTL(b)));
test('studio rejects incorrect count and oversized input before parsing', () => {
  const b = sampleSTL();
  new DataView(b).setUint32(80, 1000001, true);
  assert.throws(() => parseSTL(b));
  assert.throws(() => parseSTL(new ArrayBuffer(MAX_BYTES + 1)), /50 MiB/);
});
for (const value of [NaN, Infinity, -Infinity])
  test('studio rejects binary nonfinite coordinate ' + value, () => {
    const b = sampleSTL();
    new DataView(b).setFloat32(96, value, true);
    assert.throws(() => parseSTL(b), /finite/);
  });
test('studio ASCII scientific notation, tabs, CR-only lines and multiple solids', () => {
  const text = ascii('-1e-12 0 0|1e-12 0 0|0 1E-12 0').replaceAll(' ', '\t').replaceAll('\n', '\r');
  assert.equal(parse(text + text).positions.length, 18);
  assert.equal(parse(text).positions[0], -1e-12);
});
for (const text of [
  ascii().replace('endloop', 'bad'),
  ascii().replace('vertex 1', 'vertex NaN'),
  ascii().replace('vertex 1', 'vertex Infinity'),
  ascii() + 'garbage',
  ascii().replace('endsolid model', ''),
  ascii().replace('facet normal', 'facetnormal'),
  ascii().replace('1 0 0', '1e999 0 0'),
])
  test('studio rejects malformed ASCII ' + text.slice(0, 60), () => assert.throws(() => parse(text)));
for (const x of ['0.12345678901234567', '-12345678901234.5', '1e-35', '1e35'])
  test('studio full precision retains ASCII coordinate ' + x, () => {
    const p = parse(ascii(x + ' 0 0|0 2 0|0 0 3'));
    const r = convertParsed(p, s());
    assert.equal(readOBJ(r.text).positions[0], Number(x));
    assert.equal(r.verification.maxError, 0);
  });
test('studio flat and degenerate triangles are retained without zero normals', () => {
  const p = parse(ascii('0 0 0|0 0 0|0 0 0'));
  const r = convertParsed(p, s({ normals: 'flat' }));
  assert.equal(r.triangles, 1);
  assert.equal(r.output.degenerate, 1);
  assert.ok(!r.text.includes('vn '));
  assert.match(r.warnings.join(' '), /omitted/);
});
test('studio exact indexing preserves winding and corner coordinates', () => {
  const r = convertParsed(cube(), s({ welding: 'exact' }));
  assert.equal(r.vertices, 8);
  assert.equal(r.triangles, 12);
  assert.deepEqual(readOBJ(r.text).positions, cube().positions);
});
test('studio Euclidean tolerance checks neighboring cells and reports changes', () => {
  const p = parse(ascii('0.099 0 0|0.101 0 0|0 1 0'));
  const r = convertParsed(p, s({ welding: 'tolerance', tolerance: 0.01 }));
  assert.equal(r.vertices, 2);
  assert.equal(r.output.degenerate, 1);
  assert.ok(r.verification.maxError <= 0.01);
  assert.equal(r.triangles, 1);
  assert.match(r.warnings.join(' '), /new degenerate/);
});
test('studio tolerance never merges diagonal points outside radius', () => {
  const p = parse(ascii('0 0 0|0.09 0.09 0|0 1 0'));
  assert.equal(convertParsed(p, s({ welding: 'tolerance', tolerance: 0.1 })).vertices, 3);
});
for (const normals of ['none', 'source', 'flat', 'smooth'])
  test('studio independently opens ' + normals + ' normals with Three OBJLoader', () => {
    const r = convertParsed(cube(), s({ welding: 'exact', normals }));
    const obj = new OBJLoader().parse(r.text);
    let triangles = 0;
    obj.traverse((o) => {
      if (o.isMesh) {
        triangles += o.geometry.attributes.position.count / 3;
        assert.ok([...o.geometry.attributes.position.array].every(Number.isFinite));
        o.geometry.dispose();
        for (const m of [].concat(o.material)) m.dispose();
      }
    });
    assert.equal(triangles, 12);
    assert.doesNotMatch(r.text, /NaN|Infinity/);
  });
test('studio invalid source normals fallback and inconsistent normals counted', () => {
  const p = cube();
  assert.equal(normalIssues(p).invalid, 12);
  const r = convertParsed(p, s({ normals: 'source' }));
  assert.match(r.warnings.join(' '), /12 invalid/);
  const t = parse(ascii(undefined, '0 0 -1'));
  assert.equal(normalIssues(t).inconsistent, 1);
  assert.match(convertParsed(t, s({ normals: 'source' })).text, /vn 0 0 1/);
});
test('studio binary NaN normals safely replaced rather than exported', () => {
  const p = cube();
  p.normals[0] = NaN;
  assert.doesNotMatch(convertParsed(p, s({ normals: 'source' })).text, /NaN/);
});
for (const [source, target, expected] of [
  ['mm', 'cm', 0.1],
  ['mm', 'm', 0.001],
  ['mm', 'in', 1 / 25.4],
  ['cm', 'mm', 10],
  ['cm', 'm', 0.01],
  ['in', 'mm', 25.4],
  ['m', 'mm', 1000],
])
  test('studio units ' + source + ' to ' + target, () => near(factor(s({ source, target })), expected));
test('studio unspecified units are not inferred', () => {
  assert.equal(factor(s()), 1);
  assert.throws(() => factor(s({ source: 'mm' })), /both/);
});
test('studio orientation rotations preserve handedness and reverse each other', () => {
  const p = cube().positions,
    a = transform(p, s({ orientation: 'z-y' })),
    b = transform(a, s({ orientation: 'y-z' }));
  assert.deepEqual(b, p);
  near(metrics(a, true).volume, 1000);
  assert.deepEqual(Array.from(a.subarray(0, 3)), [0, 0, 0]);
});
test('studio rotations, centering and selected ground axis', () => {
  const p = cube().positions;
  const c = metrics(transform(p, s({ position: 'center' })));
  assert.deepEqual(c.min, [-5, -5, -5]);
  for (const up of ['y', 'z']) {
    const m = metrics(transform(p, s({ rotation: [35, 25, 45], position: 'ground', up })), true);
    near(m.min[up === 'y' ? 1 : 2], 0);
    near(m.area, 600);
    near(m.volume, 1000);
  }
});
for (const precision of [3, 4, 5, 6, 8])
  test('studio decimal precision ' + precision + ' reports measured displacement', () => {
    const p = parse(ascii('0.123456789 0 0|1 0 0|0 1 0'));
    const r = convertParsed(p, s({ precision }));
    near(readOBJ(r.text).positions[0], Number((0.123456789).toFixed(precision)));
    assert.ok(r.verification.changedCorners > 0);
  });
test('studio diagnostics withhold volume for open, duplicate and disconnected surfaces', () => {
  const p = cube().positions;
  assert.equal(metrics(p.slice(9), true).volume, null);
  const both = new Float64Array(p.length * 2);
  both.set(p);
  both.set(p, p.length);
  const duplicate = metrics(both, true);
  assert.ok(duplicate.health.duplicateTriangles > 0);
  assert.equal(duplicate.volume, null);
  for (let i = p.length; i < both.length; i++) if (i % 3 === 0) both[i] += 30;
  assert.equal(metrics(both, true).health.components, 2);
  assert.equal(metrics(both, true).volume, null);
});
test('studio precision creates warnings rather than silently deleting geometry', () => {
  const p = parse(ascii('0 0 0|1e-5 0 0|0 1e-5 0'));
  const r = convertParsed(p, s({ precision: 3 }));
  assert.equal(r.triangles, 1);
  assert.equal(r.output.degenerate, 1);
  assert.ok(r.warnings.length > 0);
});
test('studio independent reader rejects bad vertex and normal references', () => {
  for (const text of [
    'v 0 0 0\nf 0 1 1',
    'v 0 0 0\nf 1 2 1',
    'v 0 0 0\nf 1//1 1//1 1//1',
    'v 0 0 0\nvn 0 0 0\nf 1//1 1//1 1//1',
  ])
    assert.throws(() => readOBJ(text));
});
test('studio sanitized names cannot inject records or unsafe archive paths', () => {
  const r = convertParsed(cube(), s({ objectName: 'x\nf 99 99 99' }));
  assert.equal(readOBJ(r.text).triangles, 12);
  for (const name of ['../../secret.obj', 'CON', 'C:\\private\\part.stl', '..', 'a/b.stl'])
    assert.ok(!/[\\/]/.test(safeName(name)));
  assert.deepEqual(uniqueNames(['a.stl', 'A.stl', 'a-2.stl', 'a.stl']), [
    'a.obj',
    'A-2.obj',
    'a-2-2.obj',
    'a-3.obj',
  ]);
});
for (const name of ['preservation', 'recommended', 'optimized', 'blender'])
  test('studio ' + name + ' preset exports real geometry', () => {
    const r = convertParsed(cube(), preset(name));
    assert.equal(r.triangles, 12);
    assert.equal(r.vertices, name === 'preservation' ? 36 : 8);
  });
for (const name of ['Cube', 'Sphere', 'Cylinder', 'Torus', 'Bracket', 'Knot'])
  test('studio original sample ' + name + ' parses and exports', async () => {
    const f = sampleFile(name),
      p = parseSTL(await f.arrayBuffer()),
      r = convertParsed(p, s());
    assert.ok(r.triangles > 0);
    assert.equal(r.verification.maxError, 0);
  });
test('studio ZIP stores all uniquely named outputs with valid directory offsets', async () => {
  const names = uniqueNames(['cube.stl', 'cube.stl']),
    blob = await zipImages(
      names.map((name) => ({ name, blob: new Blob([convertParsed(cube(), s()).text]) })),
    );
  const b = new Uint8Array(await blob.arrayBuffer()),
    v = new DataView(b.buffer);
  assert.equal(v.getUint32(b.length - 22, true), 0x06054b50);
  assert.equal(v.getUint16(b.length - 12, true), 2);
  let at = 0;
  for (const name of names) {
    assert.equal(v.getUint32(at, true), 0x04034b50);
    const length = v.getUint32(at + 18, true),
      nl = v.getUint16(at + 26, true);
    assert.equal(new TextDecoder().decode(b.subarray(at + 30, at + 30 + nl)), name);
    assert.equal(
      readOBJ(new TextDecoder().decode(b.subarray(at + 30 + nl, at + 30 + nl + length))).triangles,
      12,
    );
    at += 30 + nl + length;
  }
  assert.equal(v.getUint32(at, true), 0x02014b50);
});
test('studio invalid settings cannot export misleading geometry', () => {
  for (const value of [0, -1, NaN, Infinity, 1e7])
    assert.throws(() => convertParsed(cube(), s({ scale: value })));
  assert.throws(() => validate(s({ rotation: [NaN, 0, 0] })));
  assert.throws(() => validate(s({ precision: 2 })));
});

test('coordinate underflow and non-decimal OBJ values cannot silently become zero', () => {
  assert.throws(() => parse(ascii('1e-999 0 0|1 0 0|0 1 0')), /too small/);
  assert.throws(() => readOBJ('v 0x10 0 0\nf 1 1 1'), /numeric/);
});
test('Blender preset rotates a Y-up point into the Z-up frame', () => {
  const point = transform(new Float64Array([0, 7, 0]), preset('blender'));
  assert.equal(point[2], 7);
});
test('preview of a centered far-origin mesh keeps visible detail and preserves the original', () => {
  const p = parse(ascii('100000000000000 0 0|100000000000010 0 0|100000000000000 10 0'));
  const result = convertParsed(p, s({ position: 'center' }));
  assert.equal(p.positions[0], 1e14);
  assert.equal(result.preview.positions[3] - result.preview.positions[0], 1);
  assert.equal(result.preview.center[0], 0);
});
