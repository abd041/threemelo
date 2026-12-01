import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { Box3, Vector3, BufferGeometry, Float32BufferAttribute, Euler, Matrix4, ExtrudeGeometry, Shape, Path } from 'three';
import { validateConfig } from './config.ts';
import { checkCoverage } from './fonts.mjs';
import { validateLithophane } from '../lithophane/validation.ts';
export const MAX_TRIANGLES = 300000;
function cleanContour(points, tolerance) { const p = []; for (const v of points)
    if (!p.length || v.distanceTo(p.at(-1)) > tolerance)
        p.push(v); if (p.length > 1 && p[0].distanceTo(p.at(-1)) <= tolerance)
    p.pop(); let changed = true; while (changed && p.length > 3) {
    changed = false;
    for (let i = 0; i < p.length; i++) {
        const a = p[(i + p.length - 1) % p.length], b = p[i], d = p[(i + 1) % p.length], ux = b.x - a.x, uy = b.y - a.y, vx = d.x - b.x, vy = d.y - b.y;
        if (Math.abs(ux * vy - uy * vx) <= tolerance * (Math.hypot(ux, uy) + Math.hypot(vx, vy)) && ux * vx + uy * vy >= 0) {
            p.splice(i, 1);
            changed = true;
            break;
        }
    }
} return p; }
function glyphGeometry(char, font, c, activeBevel) { const outlines = font.generateShapes(char, c.size), shapes = [], tolerance = Math.max(1e-8, c.size * 1e-7); for (const outline of outlines) {
    const sampled = outline.extractPoints(c.curveSegments), contour = cleanContour(sampled.shape, tolerance);
    if (contour.length < 3)
        continue;
    const shape = new Shape(contour);
    shape.closePath();
    for (const h of sampled.holes) {
        const points = cleanContour(h, tolerance);
        if (points.length >= 3) {
            const hole = new Path(points);
            hole.closePath();
            shape.holes.push(hole);
        }
    }
    shapes.push(shape);
} return new ExtrudeGeometry(shapes, { depth: c.depth, curveSegments: 1, bevelEnabled: activeBevel, bevelSize: c.bevelSize, bevelThickness: c.bevelThickness, bevelSegments: c.bevelSegments, steps: 1 }); }
export function buildText(input, font) {
    const c = validateConfig(input), coverage = checkCoverage(c.text, font);
    if (coverage.complex)
        throw Error('This editor does not shape complex scripts or uncomposed combining marks. Use supported Latin text or a pre-shaped SVG in the Logo Generator.');
    if (coverage.missing.length)
        throw Error(`${coverage.missing.length} unsupported character${coverage.missing.length === 1 ? '' : 's'} in this font. Try Gentilis for Latin accents, load another font, or remove unsupported characters.`);
    const rows = [], parts = [];
    let vertices = 0, triangles = 0;
    const activeBevel = c.bevelEnabled && c.bevelSize > 0 && c.bevelThickness > 0;
    try {
        for (const line of c.text.split('\n')) {
            let advance = 0;
            const glyphs = [];
            const characters = Array.from(line);
            for (let j = 0; j < characters.length; j++) {
                const char = characters[j], glyph = font.data.glyphs[char];
                if (char.trim() && glyph.o) {
                    const commands = glyph.o.split(' ').length;
                    if (commands * c.curveSegments * (activeBevel ? c.bevelSegments : 1) > 1500000)
                        throw Error('This glyph is too complex. Reduce curve resolution or bevel segments.');
                    const geometry = glyphGeometry(char, font, c, activeBevel);
                    const count = geometry.attributes.position.count;
                    vertices += count;
                    triangles += count / 3;
                    if (triangles > MAX_TRIANGLES) {
                        geometry.dispose();
                        throw Error('Text exceeds the 300,000-triangle budget. Shorten the text or reduce curve/bevel detail.');
                    }
                    glyphs.push({ geometry, x: advance });
                    parts.push(geometry);
                }
                advance += glyph.ha / font.data.resolution * c.size + (j < characters.length - 1 ? c.spacing : 0);
            }
            rows.push({ glyphs, width: advance });
        }
        if (!vertices)
            return { empty: true, positions: new Float32Array(), normals: new Float32Array(), indices: new Uint32Array(), groups: [], dimensions: [0, 0, 0], triangles: 0, vertices: 0, lines: rows.length, layoutWidths: rows.map(r => r.width), warnings: [] };
        const width = Math.max(...rows.map(r => r.width)), positions = new Float32Array(vertices * 3), normals = new Float32Array(vertices * 3), groups = [];
        let cursor = 0;
        rows.forEach((row, line) => { const shift = c.align === 'center' ? (width - row.width) / 2 : c.align === 'right' ? width - row.width : 0; for (const { geometry, x } of row.glyphs) {
            geometry.translate(x + shift, line * -c.size * c.lineHeight, 0);
            positions.set(geometry.attributes.position.array, cursor * 3);
            normals.set(geometry.attributes.normal.array, cursor * 3);
            for (const g of geometry.groups)
                groups.push({ start: cursor + g.start, count: g.count, materialIndex: g.materialIndex });
            cursor += geometry.attributes.position.count;
        } });
        const box = new Box3().setFromArray(positions), center = box.getCenter(new Vector3()), extent = box.getSize(new Vector3()), scale = c.printMode ? c.targetWidth / extent.x : 1;
        if (!Number.isFinite(scale) || scale <= 0 || scale > 1000)
            throw Error('Unable to scale this text to the requested width.');
        for (let i = 0; i < positions.length; i += 3) {
            positions[i] = (positions[i] - center.x) * scale;
            positions[i + 1] = (positions[i + 1] - center.y) * scale;
            positions[i + 2] -= box.min.z;
        }
        // Recompute normals after XY scaling; extrusion remains a physical millimeter value.
        const result = new BufferGeometry();
        result.setAttribute('position', new Float32BufferAttribute(positions, 3));
        toCreasedNormals(result);
        normals.set(result.attributes.normal.array);
        result.dispose();
        const dimensions = [extent.x * scale, extent.y * scale, extent.z];
        if (dimensions.some(n => !Number.isFinite(n) || n > 10000))
            throw Error('Text dimensions exceed the safe scene range.');
        const warnings = [];
        if (c.spacing < 0)
            warnings.push('Negative spacing can overlap letters; no Boolean union is performed.');
        if (c.lineHeight < 1.2)
            warnings.push('Tight line spacing can overlap glyphs. Inspect your design.');
        if (activeBevel)
            warnings.push('Bevel self-intersections are not tested. Use no bevel for a simpler printing mesh.');
        if (c.printMode && Math.min(c.size * scale * .05, c.depth) < .8)
            warnings.push('Small dimensions may produce thin features. Stroke thickness is not measured; inspect the sliced model.');
        // Some bundled outlines contain repeated/collinear points. Drop zero-area
        // triangles and compact material groups before displaying or serializing them.
        const cleanedPositions = new Float32Array(positions.length), cleanedNormals = new Float32Array(normals.length), cleanedGroups = [];
        let kept = 0, removed = 0;
        const tolerance = Math.max(1e-7, Math.max(...dimensions) * 1e-8);
        for (const group of groups) {
            const start = kept;
            for (let j = group.start; j < group.start + group.count; j += 3) {
                const i = j * 3, ux = positions[i + 3] - positions[i], uy = positions[i + 4] - positions[i + 1], uz = positions[i + 5] - positions[i + 2], vx = positions[i + 6] - positions[i], vy = positions[i + 7] - positions[i + 1], vz = positions[i + 8] - positions[i + 2];
                if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) <= tolerance * tolerance) {
                    removed++;
                    continue;
                }
                cleanedPositions.set(positions.subarray(i, i + 9), kept * 3);
                cleanedNormals.set(normals.subarray(i, i + 9), kept * 3);
                kept += 3;
            }
            if (kept > start)
                cleanedGroups.push({ start, count: kept - start, materialIndex: group.materialIndex });
        }
        if (removed)
            warnings.push(`Removed ${removed} zero-area triangles from the font outlines. Remaining topology is checked separately.`);
        return { empty: false, positions: cleanedPositions.slice(0, kept * 3), normals: cleanedNormals.slice(0, kept * 3), indices: Uint32Array.from({ length: kept }, (_, i) => i), groups: cleanedGroups, dimensions, triangles: kept / 3, vertices: kept, lines: rows.length, layoutWidths: rows.map(r => r.width * scale), warnings, removedDegenerate: removed };
    }
    finally {
        parts.forEach(g => g.dispose());
    }
}
export function transformedMesh(data, c) { const rotation = new Matrix4().makeRotationFromEuler(new Euler(c.rotationX * Math.PI / 180, c.rotationY * Math.PI / 180, c.rotationZ * Math.PI / 180)), p = data.positions.slice(), v = new Vector3(); let minZ = Infinity; for (let i = 0; i < p.length; i += 3) {
    v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(rotation);
    p.set([v.x, v.y, v.z], i);
    minZ = Math.min(minZ, p[i + 2]);
} for (let i = 2; i < p.length; i += 3)
    p[i] -= minZ; return { positions: p, indices: data.indices }; }
export function inspectTextMesh(data, c) { if (data.empty)
    return null; const mesh = transformedMesh(data, c), report = validateLithophane(mesh); const errors = report.errors.filter(message => message !== 'Mesh must be one connected component.'); return { ...report, valid: errors.length === 0, errors, componentWarning: report.components > 1 ? `${report.components} disconnected solids or glyph islands. Letters are not joined.` : 'One connected component; self-intersections are not checked.' }; }
