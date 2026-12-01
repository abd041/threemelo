import type { Vec3, Transform, Unit, Metrics, Parsed, Diagnostics } from './types.ts';
export const MAX_BYTES = 50 * 1024 * 1024, MAX_TRIANGLES = 1000000, TOPOLOGY_LIMIT = 100000, MAX_COORD = 1e9;
export const identity = (): Transform => ({ translation: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] });
export const unitLabels: Record<Unit, string> = { unitless: 'Unitless', mm: 'Millimeters', cm: 'Centimeters', m: 'Meters', in: 'Inches' };
export function faceNormals(p: Float32Array) { const normals = new Float32Array(p.length); for (let i = 0; i < p.length; i += 9) {
    const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
    let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
    const length = Math.hypot(x, y, z) || 1;
    x /= length;
    y /= length;
    z /= length;
    for (let j = 0; j < 9; j += 3) {
        normals[i + j] = x;
        normals[i + j + 1] = y;
        normals[i + j + 2] = z;
    }
} return normals; }
export function unitFactor(source: Unit, display: Unit) { if (source === 'unitless' || display === 'unitless')
    return 1; const mm = { mm: 1, cm: 10, m: 1000, in: 25.4 }; return mm[source] / mm[display]; }
export function validateTransform(t: Transform) { if (t.scale.some(x => !Number.isFinite(x) || x < .0001 || x > 10000) || t.rotation.some(x => !Number.isFinite(x) || Math.abs(x) > 360000) || t.translation.some(x => !Number.isFinite(x) || Math.abs(x) > MAX_COORD))
    throw Error('Use positive scales from 0.0001 to 10,000, finite angles within ±360,000° and translations within ±1 billion.'); }
// Matches Three.js Euler XYZ: rotation matrix Rx * Ry * Rz, after scaling.
export function transformPoint(p: Vec3, t: Transform): Vec3 { let [x, y, z] = p.map((v, i) => v * t.scale[i]); const [a, b, c] = t.rotation.map(v => v * Math.PI / 180); [x, y] = [Math.cos(c) * x - Math.sin(c) * y, Math.sin(c) * x + Math.cos(c) * y]; [x, z] = [Math.cos(b) * x + Math.sin(b) * z, -Math.sin(b) * x + Math.cos(b) * z]; [y, z] = [Math.cos(a) * y - Math.sin(a) * z, Math.sin(a) * y + Math.cos(a) * z]; return [x + t.translation[0], y + t.translation[1], z + t.translation[2]]; }
export function distance(a: Vec3, b: Vec3, t: Transform = identity()) { const x = transformPoint(a, t), y = transformPoint(b, t); return Math.hypot(...x.map((v, i) => v - y[i])); }
const point = (p: ArrayLike<number>, i: number): Vec3 => [p[i], p[i + 1], p[i + 2]];
const cross = (a: Vec3, b: Vec3, c: Vec3): Vec3 => { const u = b.map((v, i) => v - a[i]), v = c.map((n, i) => n - a[i]); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
function coordinate(n: number) { if (!Number.isFinite(n) || Math.abs(n) > MAX_COORD)
    throw Error('Invalid coordinate: values must be finite and within ±1 billion.'); return n; }
export function parseSTL(buffer: ArrayBuffer): Parsed {
    if (!buffer.byteLength)
        throw Error('This file is empty. Export a triangle mesh as STL and try again.');
    if (buffer.byteLength > MAX_BYTES)
        throw Error('Maximum file size is 50 MiB (52,428,800 bytes).');
    if (buffer.byteLength >= 84) {
        const v = new DataView(buffer), count = v.getUint32(80, true);
        if (84 + count * 50 === buffer.byteLength) {
            if (!count || count > MAX_TRIANGLES)
                throw Error('STL must contain 1 to 1,000,000 triangles.');
            const p = new Float32Array(count * 9);
            for (let i = 0; i < count; i++)
                for (let j = 0; j < 9; j++)
                    p[i * 9 + j] = coordinate(v.getFloat32(96 + i * 50 + j * 4, true));
            return { positions: p, encoding: 'Binary' };
        }
    }
    const text = new TextDecoder('utf-8', { fatal: false }).decode(buffer).trim();
    if (!/^solid(?:\s|$)/i.test(text) || /\u0000/.test(text))
        throw Error('Invalid or truncated binary STL: file length must match its triangle count.');
    // Full grammar validation in two passes prevents partial parsing and excessive allocation.
    const number = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?';
    const facet = new RegExp(`facet\\s+normal\\s+(${number})\\s+(${number})\\s+(${number})\\s+outer\\s+loop\\s+vertex\\s+(${number})\\s+(${number})\\s+(${number})\\s+vertex\\s+(${number})\\s+(${number})\\s+(${number})\\s+vertex\\s+(${number})\\s+(${number})\\s+(${number})\\s+endloop\\s+endfacet`, 'iy');
    let count = 0, output: Float32Array | undefined;
    for (let pass = 0; pass < 2; pass++) {
        let cursor = 0, index = 0, solids = 0;
        while (cursor < text.length) {
            const header = /solid[^\r\n]*(?:\r?\n|$)/iy;
            header.lastIndex = cursor;
            const h = header.exec(text);
            if (!h)
                throw Error('Malformed ASCII STL: expected a solid header.');
            cursor = header.lastIndex;
            solids++;
            while (true) {
                while (/\s/.test(text[cursor] || '') && cursor < text.length)
                    cursor++;
                if (/^endsolid\b/i.test(text.slice(cursor, cursor + 9))) {
                    const end = /endsolid[^\r\n]*(?:\r?\n|$)/iy;
                    end.lastIndex = cursor;
                    end.exec(text);
                    cursor = end.lastIndex;
                    break;
                }
                facet.lastIndex = cursor;
                const f = facet.exec(text);
                if (!f)
                    throw Error('Malformed ASCII STL: each facet needs a normal, three vertices, endloop and endfacet.');
                for (let j = 1; j <= 12; j++) {
                    const n = coordinate(Number(f[j]));
                    if (pass && j >= 4)
                        output![index * 9 + j - 4] = n;
                }
                index++;
                if (index > MAX_TRIANGLES)
                    throw Error('Maximum 1,000,000 triangles.');
                cursor = facet.lastIndex;
            }
            while (cursor < text.length && /\s/.test(text[cursor]))
                cursor++;
        }
        if (!index || !solids)
            throw Error('No triangle geometry found.');
        if (!pass) {
            count = index;
            output = new Float32Array(count * 9);
        }
    }
    return { positions: output!, encoding: 'ASCII' };
}
export function analyze(p: Float32Array, t: Transform = identity(), topology = true): Metrics {
    validateTransform(t);
    if (!p.length || p.length % 9 || p.length / 9 > MAX_TRIANGLES)
        throw Error('Invalid triangle geometry.');
    const min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 3) {
        const a = transformPoint(point(p, i), t);
        a.forEach((v, j) => { if (!Number.isFinite(v))
            throw Error('Transformed geometry is not finite.'); min[j] = Math.min(min[j], v); max[j] = Math.max(max[j], v); });
    }
    const dimensions = max.map((v, i) => v - min[i]) as Vec3, n = p.length / 9;
    const extent = Math.max(...dimensions);
    if (!(extent > 0))
        throw Error('Model has no measurable extent.');
    let area = 0, areaCorrection = 0, volume = 0, volumeCorrection = 0, degenerate = 0;
    for (let i = 0; i < n; i++) {
        const a = transformPoint(point(p, i * 9), t), b = transformPoint(point(p, i * 9 + 3), t), c = transformPoint(point(p, i * 9 + 6), t), normal = cross(a, b, c), faceArea = Math.hypot(...normal) / 2;
        if (faceArea <= extent * extent * 1e-14)
            degenerate++;
        const ar = faceArea - areaCorrection, as = area + ar;
        areaCorrection = (as - area) - ar;
        area = as;
        const value = ((a[0] - min[0]) * normal[0] + (a[1] - min[1]) * normal[1] + (a[2] - min[2]) * normal[2]) / 6;
        const vr = value - volumeCorrection, vs = volume + vr;
        volumeCorrection = (vs - volume) - vr;
        volume = vs;
    }
    let diagnostics: Diagnostics | null = null, volumeReason = 'Topology not analyzed (limit: 100,000 triangles).', reliable = false;
    if (topology && n <= TOPOLOGY_LIMIT) {
        // Native-coordinate quantized welding: same rounded cell, extent * 1e-7; no claim of Euclidean-radius welding.
        let lo = Infinity, hi = -Infinity;
        const nativeMin = [Infinity, Infinity, Infinity], nativeMax = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < p.length; i++) {
            coordinate(p[i]);
            nativeMin[i % 3] = Math.min(nativeMin[i % 3], p[i]);
            nativeMax[i % 3] = Math.max(nativeMax[i % 3], p[i]);
            lo = Math.min(lo, p[i]);
            hi = Math.max(hi, p[i]);
        }
        const tolerance = Math.max(...nativeMax.map((v, i) => v - nativeMin[i])) * 1e-7 || Math.max(Math.abs(lo), Math.abs(hi)) * Number.EPSILON;
        const verts = new Map<string, number>(), edges = new Map<string, {
            count: number;
            direction: number;
            face: number;
        }>(), parent = new Int32Array(n);
        for (let i = 0; i < n; i++)
            parent[i] = i;
        const root = (i: number): number => { while (parent[i] !== i) {
            parent[i] = parent[parent[i]];
            i = parent[i];
        } return i; };
        for (let i = 0; i < n; i++) {
            const ids: number[] = [];
            for (let j = 0; j < 3; j++) {
                const a = point(p, i * 9 + j * 3), key = a.map((v, k) => Math.round((v - nativeMin[k]) / tolerance)).join(',');
                let id = verts.get(key);
                if (id === undefined) {
                    id = verts.size;
                    verts.set(key, id);
                }
                ids.push(id);
            }
            for (let j = 0; j < 3; j++) {
                const a = ids[j], b = ids[(j + 1) % 3], key = a < b ? `${a}:${b}` : `${b}:${a}`, e = edges.get(key);
                if (e) {
                    e.count++;
                    e.direction += a < b ? 1 : -1;
                    parent[root(i)] = root(e.face);
                }
                else
                    edges.set(key, { count: 1, direction: a < b ? 1 : -1, face: i });
            }
        }
        let boundaryEdges = 0, nonManifoldEdges = 0, inconsistentEdges = 0;
        for (const e of edges.values()) {
            if (e.count === 1)
                boundaryEdges++;
            if (e.count > 2)
                nonManifoldEdges++;
            if (e.count === 2 && e.direction !== 0)
                inconsistentEdges++;
        }
        const components = new Set<number>();
        for (let i = 0; i < n; i++)
            components.add(root(i));
        const closed = boundaryEdges === 0 && nonManifoldEdges === 0 && inconsistentEdges === 0 && degenerate === 0;
        diagnostics = { uniqueVertices: verts.size, boundaryEdges, nonManifoldEdges, inconsistentEdges, components: components.size, closed, tolerance };
        reliable = closed && components.size === 1;
        volumeReason = !closed ? 'Unavailable: open, non-manifold, degenerate or inconsistent mesh.' : components.size > 1 ? 'Unavailable: multiple shells may overlap or enclose cavities.' : 'Topology-qualified estimate; self-intersections are not tested.';
    }
    return { triangles: n, min, max, dimensions, area, volume: reliable ? Math.abs(volume) : null, degenerate, diagnostics, volumeReason };
}
export function exportGeometry(p: Float32Array, t: Transform, format: 'stl' | 'ascii' | 'obj'): Blob {
    validateTransform(t);
    if (!p.length || p.length % 9)
        throw Error('Load valid geometry before exporting.');
    const n = p.length / 9, buffer = format === 'stl' ? new ArrayBuffer(84 + n * 50) : null, view = buffer ? new DataView(buffer) : null, chunks: string[] = [];
    if (view)
        view.setUint32(80, n, true);
    else
        chunks.push(format === 'ascii' ? 'solid ThreeMelo\n' : '# ThreeMelo local export; native coordinate units\no Model\n');
    let block = '';
    for (let i = 0; i < n; i++) {
        const a = transformPoint(point(p, i * 9), t), b = transformPoint(point(p, i * 9 + 3), t), c = transformPoint(point(p, i * 9 + 6), t), normal = cross(a, b, c), len = Math.hypot(...normal), normalUnit = normal.map(x => len ? x / len : 0), vertices = [...a, ...b, ...c];
        if (vertices.some(x => !Number.isFinite(x) || Math.abs(x) > 3e38))
            throw Error('Coordinates exceed export precision.');
        if (view) {
            [...normalUnit, ...vertices].forEach((x, j) => view.setFloat32(84 + i * 50 + j * 4, x, true));
        }
        else if (format === 'obj') {
            block += `v ${a.join(' ')}\nv ${b.join(' ')}\nv ${c.join(' ')}\nf ${i * 3 + 1} ${i * 3 + 2} ${i * 3 + 3}\n`;
        }
        else
            block += `facet normal ${normalUnit.join(' ')}\nouter loop\nvertex ${a.join(' ')}\nvertex ${b.join(' ')}\nvertex ${c.join(' ')}\nendloop\nendfacet\n`;
        if (block.length > 65536) {
            chunks.push(block);
            block = '';
        }
    }
    if (buffer)
        return new Blob([buffer], { type: 'model/stl' });
    chunks.push(block);
    if (format === 'ascii')
        chunks.push('endsolid ThreeMelo\n');
    return new Blob(chunks, { type: format === 'obj' ? 'text/plain' : 'model/stl' });
}
