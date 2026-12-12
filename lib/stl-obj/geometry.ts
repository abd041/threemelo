import { diagnose } from '../obj/geometry.ts';
import { factor, validate, defaults, PREVIEW_TRIANGLES } from './settings.ts';
import type { Settings, Vec3 } from './settings.ts';
import { parseSTL } from './parser.ts';
import type { Parsed } from './parser.ts';
import { readOBJ } from './reader.ts';
export { parseSTL };
export function cross(p: Float64Array, i: number): Vec3 {
  const a = p[i + 3] - p[i],
    b = p[i + 4] - p[i + 1],
    c = p[i + 5] - p[i + 2],
    d = p[i + 6] - p[i],
    e = p[i + 7] - p[i + 1],
    f = p[i + 8] - p[i + 2];
  return [b * f - c * e, c * d - a * f, a * e - b * d];
}
export function bounds(p: Float64Array) {
  const min: Vec3 = [Infinity, Infinity, Infinity],
    max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i++) {
    if (!Number.isFinite(p[i])) throw Error('Non-finite geometry.');
    min[i % 3] = Math.min(min[i % 3], p[i]);
    max[i % 3] = Math.max(max[i % 3], p[i]);
  }
  return { min, max, dimensions: max.map((v, i) => v - min[i]) as Vec3 };
}
export function metrics(p: Float64Array, topology = false) {
  const b = bounds(p);
  let area = 0,
    volume = 0,
    degenerate = 0,
    ac = 0,
    vc = 0;
  for (let i = 0; i < p.length; i += 9) {
    const n = cross(p, i),
      length = Math.hypot(...n);
    if (!length) degenerate++;
    const a = length / 2 - ac,
      at = area + a;
    ac = at - area - a;
    area = at;
    const v =
        ((p[i] - b.min[0]) * n[0] + (p[i + 1] - b.min[1]) * n[1] + (p[i + 2] - b.min[2]) * n[2]) / 6 - vc,
      vt = volume + v;
    vc = vt - volume - v;
    volume = vt;
  }
  if (!Number.isFinite(area) || !Number.isFinite(volume))
    throw Error('Geometry exceeds numerical range. Reduce the coordinate scale.');
  const health = topology ? diagnose(p) : null;
  const closed = health
    ? !(
        degenerate ||
        health.boundaryEdges ||
        health.nonManifoldEdges ||
        health.inconsistentEdges ||
        health.duplicateTriangles
      )
    : null;
  let unique: number | null = null;
  if (health) {
    const keys = new Set<string>();
    for (let i = 0; i < p.length; i += 3) keys.add(p[i] + ',' + p[i + 1] + ',' + p[i + 2]);
    unique = keys.size;
  }
  return {
    ...b,
    triangles: p.length / 9,
    vertices: p.length / 3,
    unique,
    area,
    volume: closed && health?.components === 1 ? Math.abs(volume) : null,
    degenerate,
    health,
    closed,
  };
}
export type Metrics = ReturnType<typeof metrics>;
function rotate(a: Vec3, s: Settings): Vec3 {
  let [x, y, z] = a;
  if (s.orientation === 'z-y') [y, z] = [z, -y];
  if (s.orientation === 'y-z') [y, z] = [-z, y];
  const [rx, ry, rz] = s.rotation.map((v) => (v * Math.PI) / 180);
  [x, y] = [Math.cos(rz) * x - Math.sin(rz) * y, Math.sin(rz) * x + Math.cos(rz) * y];
  [x, z] = [Math.cos(ry) * x + Math.sin(ry) * z, -Math.sin(ry) * x + Math.cos(ry) * z];
  [y, z] = [Math.cos(rx) * y - Math.sin(rx) * z, Math.sin(rx) * y + Math.cos(rx) * z];
  return [x, y, z];
}
export function transform(p: Float64Array, s: Settings) {
  validate(s);
  const f = factor(s);
  if (
    f === 1 &&
    s.orientation === 'preserve' &&
    s.position === 'preserve' &&
    s.rotation.every((v) => v === 0)
  )
    return p;
  const out = new Float64Array(p.length);
  for (let i = 0; i < p.length; i += 3) out.set(rotate([p[i] * f, p[i + 1] * f, p[i + 2] * f], s), i);
  if (s.position !== 'preserve') {
    const b = bounds(out),
      center = b.min.map((v, i) => v + (b.max[i] - v) / 2),
      up = s.up === 'y' ? 1 : 2;
    for (let i = 0; i < out.length; i++)
      out[i] -= s.position === 'ground' ? (i % 3 === up ? b.min[up] : 0) : center[i % 3];
  }
  bounds(out);
  return out;
}
export function normalIssues(parsed: Parsed) {
  let invalid = 0,
    inconsistent = 0;
  for (let i = 0; i < parsed.positions.length / 9; i++) {
    const n = parsed.normals.subarray(i * 3, i * 3 + 3),
      l = Math.hypot(...n),
      c = cross(parsed.positions, i * 9),
      cl = Math.hypot(...c);
    if (!Number.isFinite(l) || l === 0) invalid++;
    else if (cl && n.reduce((sum, v, j) => sum + ((v / l) * c[j]) / cl, 0) < 0.999) inconsistent++;
  }
  return { invalid, inconsistent };
}
export function preview(p: Float64Array, reference: ReturnType<typeof bounds>, normals?: Float32Array) {
  const size = Math.max(...reference.dimensions) || 1,
    center = reference.min.map((v, i) => v + reference.dimensions[i] / 2),
    count = p.length / 9,
    stride = Math.max(1, Math.ceil(count / PREVIEW_TRIANGLES)),
    out = new Float32Array(Math.ceil(count / stride) * 9),
    ns = normals ? new Float32Array(out.length) : null;
  for (let i = 0, j = 0; i < count; i += stride, j += 9)
    for (let k = 0; k < 9; k++) {
      out[j + k] = (p[i * 9 + k] - center[k % 3]) / size;
      if (ns) ns[j + k] = normals![i * 9 + k];
    }
  const b = bounds(p),
    min = b.min.map((v, i) => (v - center[i]) / size) as Vec3,
    max = b.max.map((v, i) => (v - center[i]) / size) as Vec3;
  return {
    positions: out,
    normals: ns,
    center,
    size,
    metrics: { min, max, dimensions: max.map((v, i) => v - min[i]) },
    reduced: stride > 1,
    total: count,
  };
}
export type Preview = ReturnType<typeof preview>;
export function inspect(parsed: Parsed, settings: Settings, topology = false) {
  const transformed = transform(parsed.positions, settings),
    input = metrics(parsed.positions, topology),
    configured = transformed === parsed.positions ? input : metrics(transformed, false),
    reference = input;
  return {
    format: parsed.format,
    input,
    configured,
    original: preview(parsed.positions, reference),
    planned: preview(transformed, configured),
    normalIssues: normalIssues(parsed),
  };
}
export type Inspection = ReturnType<typeof inspect>;
export function convertParsed(parsed: Parsed, s: Settings, progress: (stage: string) => void = () => {}) {
  validate(s);
  progress('Converting');
  const p = transform(parsed.positions, s),
    n = p.length / 3,
    indices = new Uint32Array(n),
    direct = s.welding === 'preserve' && s.precision === 'auto',
    vertices = direct ? p : new Float64Array(p.length),
    map = new Map<string, number>(),
    cells = new Map<string, number[]>();
  let count = 0;
  if ((s.welding === 'tolerance' || s.normals === 'smooth') && n / 3 > 100000)
    throw Error(
      'Tolerance welding and smooth normals require at most 100,000 triangles. Use exact merging or flat normals for this model.',
    );
  const key = (x: number, y: number, z: number) => x + ',' + y + ',' + z;
  if (direct) {
    count = n;
    for (let i = 0; i < n; i++) indices[i] = i;
  } else
    for (let i = 0; i < n; i++) {
      const x = p[i * 3],
        y = p[i * 3 + 1],
        z = p[i * 3 + 2];
      let id: number | undefined;
      if (s.welding === 'exact') id = map.get(key(x, y, z));
      if (s.welding === 'tolerance') {
        const q = [x, y, z].map((v) => Math.floor(v / s.tolerance));
        if (q.some((v) => !Number.isSafeInteger(v)))
          throw Error('Welding tolerance is too small for the model coordinates.');
        let best = Infinity;
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++)
            for (let c = -1; c <= 1; c++)
              for (const j of cells.get(key(q[0] + a, q[1] + b, q[2] + c)) || []) {
                const distance = Math.hypot(
                  x - vertices[j * 3],
                  y - vertices[j * 3 + 1],
                  z - vertices[j * 3 + 2],
                );
                if (distance <= s.tolerance && distance < best) {
                  id = j;
                  best = distance;
                }
              }
        if (id === undefined) {
          const k = key(...(q as Vec3)),
            list = cells.get(k) || [];
          list.push(count);
          cells.set(k, list);
        }
      }
      if (id === undefined) {
        id = count++;
        vertices.set([x, y, z], id * 3);
        if (s.welding === 'exact') map.set(key(x, y, z), id);
      }
      indices[i] = id;
    }
  // Precision applies to actual exported vertices, before normal generation.
  const rounded = vertices.subarray(0, count * 3);
  if (s.precision !== 'auto')
    for (let i = 0; i < rounded.length; i++) rounded[i] = Number(rounded[i].toFixed(s.precision));
  const output = direct ? p : new Float64Array(p.length);
  if (!direct)
    for (let i = 0; i < n; i++) output.set(rounded.subarray(indices[i] * 3, indices[i] * 3 + 3), i * 3);
  const smooth = new Map<string, Vec3>();
  if (s.normals === 'smooth')
    for (let i = 0; i < output.length; i += 9) {
      const normal = cross(output, i);
      for (let j = 0; j < 9; j += 3) {
        const k = output.subarray(i + j, i + j + 3).join(','),
          v = smooth.get(k) || [0, 0, 0];
        for (let c = 0; c < 3; c++) v[c] += normal[c];
        smooth.set(k, v);
      }
    }
  const chunks: string[] = [],
    names = s.objectName.replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 100) || 'ConvertedMesh';
  let block = s.comments
    ? '# ThreeMelo local STL to OBJ; units are user-selected, no materials or textures\n'
    : '';
  block += 'o ' + names + '\ng ' + names + '\ns ' + (s.normals === 'smooth' ? '1' : 'off') + '\n';
  const append = (line: string) => {
    block += line;
    if (block.length > 65536) {
      chunks.push(block);
      block = '';
    }
  };
  for (let i = 0; i < count; i++) append('v ' + rounded.subarray(i * 3, i * 3 + 3).join(' ') + '\n');
  const refs = new Uint32Array(s.normals === 'none' ? 0 : n);
  let normalCount = 0,
    omitted = 0,
    replaced = 0;
  if (s.normals !== 'none')
    for (let i = 0; i < output.length; i += 9) {
      const c = cross(output, i),
        cl = Math.hypot(...c);
      let source = rotate(Array.from(parsed.normals.subarray(i / 3, i / 3 + 3)) as Vec3, s),
        sl = Math.hypot(...source);
      if (
        !Number.isFinite(sl) ||
        !sl ||
        !cl ||
        source.reduce((sum, v, j) => sum + ((v / sl) * c[j]) / cl, 0) < 0.999
      ) {
        source = c;
        sl = cl;
        if (s.normals === 'source') replaced++;
      }
      if (!cl) {
        omitted++;
        continue;
      }
      if (s.normals !== 'smooth') {
        const normal = s.normals === 'source' ? source : c,
          l = s.normals === 'source' ? sl : cl;
        if (!l) {
          omitted++;
          continue;
        }
        append('vn ' + normal.map((v) => v / l).join(' ') + '\n');
        normalCount++;
        for (let j = 0; j < 3; j++) refs[i / 3 + j] = normalCount;
      } else
        for (let j = 0; j < 9; j += 3) {
          let normal = smooth.get(output.subarray(i + j, i + j + 3).join(','))!,
            l = Math.hypot(...normal);
          if (!l) {
            normal = c;
            l = cl;
          }
          if (!l) {
            omitted++;
            continue;
          }
          append('vn ' + normal.map((v) => v / l).join(' ') + '\n');
          refs[(i + j) / 3] = ++normalCount;
        }
    }
  for (let i = 0; i < n; i += 3) {
    const face = [0, 1, 2].map((j) => indices[i + j] + 1 + (refs[i + j] ? '//' + refs[i + j] : ''));
    append('f ' + face.join(' ') + '\n');
  }
  chunks.push(block);
  const text = chunks.join('');
  chunks.length = 0;
  progress('Verifying');
  const reopened = readOBJ(text);
  if (reopened.triangles !== p.length / 9 || reopened.vertices !== count)
    throw Error('OBJ verification failed: record counts differ.');
  let maxError = 0,
    changed = 0,
    reversed = 0;
  for (let i = 0; i < p.length; i += 3) {
    const error = Math.hypot(
      p[i] - reopened.positions[i],
      p[i + 1] - reopened.positions[i + 1],
      p[i + 2] - reopened.positions[i + 2],
    );
    maxError = Math.max(maxError, error);
    if (error) changed++;
    const allowance =
      (s.welding === 'tolerance' ? s.tolerance : 0) +
      (s.precision === 'auto' ? 0 : Math.sqrt(3) * 0.5 * 10 ** -s.precision) +
      Math.max(Math.abs(p[i]), Math.abs(p[i + 1]), Math.abs(p[i + 2]), 1) * Number.EPSILON * 8;
    if ((s.welding !== 'tolerance' && s.precision === 'auto' && error !== 0) || error > allowance)
      throw Error('OBJ verification failed: unexpected coordinate change.');
  }
  for (let i = 0; i < p.length; i += 9) {
    const a = cross(p, i),
      b = cross(reopened.positions, i);
    if (a.reduce((sum, v, j) => sum + v * b[j], 0) < 0) reversed++;
  }
  const before = metrics(p),
    after = metrics(reopened.positions),
    warnings: string[] = [];
  if (
    !changed &&
    (reversed ||
      before.area !== after.area ||
      before.min.some((v, i) => v !== after.min[i] || before.max[i] !== after.max[i]))
  )
    throw Error('OBJ verification failed: surface area, winding or bounds changed unexpectedly.');
  if (changed)
    warnings.push(
      changed + ' face corners changed by welding or precision; maximum displacement ' + maxError + '.',
    );
  if (after.degenerate > before.degenerate)
    warnings.push(
      after.degenerate -
        before.degenerate +
        ' new degenerate triangles retained. Reduce welding tolerance or increase precision.',
    );
  if (reversed) warnings.push(reversed + ' triangles changed orientation after welding or rounding.');
  if (omitted) warnings.push('Undefined normals were omitted on degenerate geometry.');
  if (replaced)
    warnings.push(replaced + ' invalid or inconsistent source normals were recomputed where possible.');
  if (after.degenerate)
    warnings.push(
      after.degenerate + ' degenerate triangles retained; this converter does not repair geometry.',
    );
  return {
    text,
    format: parsed.format,
    triangles: after.triangles,
    vertices: count,
    input: p === parsed.positions ? before : metrics(parsed.positions),
    output: after,
    preview: preview(reopened.positions, after, s.normals === 'none' ? undefined : reopened.normals),
    warnings,
    verification: {
      passed: true,
      unchanged: changed === 0,
      maxError,
      changedCorners: changed,
      reversed,
      areaDifference: after.area - before.area,
      expectedDimensions: before.dimensions,
      actualDimensions: after.dimensions,
      tolerance:
        'Auto + preserve/exact: coordinate equality; optional welding radius + half a rounding step per axis.',
    },
  };
}
export function convertSTL(buffer: ArrayBuffer, options: { scale?: number; weld?: boolean } = {}) {
  return convertParsed(parseSTL(buffer), {
    ...defaults(),
    scale: options.scale ?? 1,
    welding: options.weld ? 'exact' : 'preserve',
  });
}
