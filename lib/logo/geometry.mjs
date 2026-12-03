import * as T from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { loadFont, checkCoverage } from '../text/fonts.mjs';
import { validateLogoText } from '../logo-utils.mjs';

export function parseSVG(svg) {
  validateLogoText(svg);
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'svg') throw Error('Invalid SVG XML. Export a valid SVG with filled outlines.');
  const allowed = new Set(['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'polygon', 'polyline', 'line', 'title', 'desc', 'defs']);
  const nodes = [...doc.querySelectorAll('*')];
  if (nodes.length > 1200 || (svg.match(/[a-df-z][\s,]*[-+.\d]/gi) || []).length > 12000) throw Error('SVG is too complex. Simplify the paths before importing.');
  for (const node of nodes) {
    if (!allowed.has(node.localName) || (node.namespaceURI && node.namespaceURI !== 'http://www.w3.org/2000/svg')) throw Error(`Unsupported SVG element: ${node.localName}. Convert text, strokes, masks and effects to filled paths.`);
    for (const a of node.attributes) {
      if (/^on|href|src/i.test(a.localName) || /url\s*\(|javascript:|data:/i.test(a.value)) throw Error('SVG external resources and active content are not supported.');
      if (a.localName === 'style' && a.value.split(';').some(rule => rule.trim() && !/^\s*(fill|fill-rule|fill-opacity|opacity|stroke|stroke-width|stroke-opacity|display|visibility)\s*:/i.test(rule))) throw Error('Unsupported SVG styling. Use basic fills and outlined paths.');
      if (/clip-path|mask|filter/i.test(a.localName)) throw Error('Convert SVG clipping, masks and filters into filled paths first.');
    }
  }
  const paths = new SVGLoader().parse(new XMLSerializer().serializeToString(doc)).paths, records = [];
  for (const path of paths) {
    const style = path.userData?.style;
    if (style?.fill === 'none' || style?.visibility === 'hidden' || style?.display === 'none' || style?.opacity === 0 || style?.fillOpacity === 0) continue;
    for (const shape of SVGLoader.createShapes(path)) records.push({ shape, color: '#' + path.color.getHexString(), opacity: (style?.fillOpacity ?? 1) * (style?.opacity ?? 1) });
  }
  if (!records.length || records.length > 200) throw Error('Use 1–200 filled shapes. Outline strokes and text before uploading.');
  return records;
}
let mono;
export async function textShapes(c) {
  const font = c.font === 'mono' ? await (mono ??= import('three/examples/fonts/droid/droid_sans_mono_regular.typeface.json', {with: {type: 'json'}}).then(m => new FontLoader().parse(m.default))) : await loadFont(c.font);
  const convert = text => c.letterCase === 'upper' ? text.toUpperCase() : c.letterCase === 'lower' ? text.toLowerCase() : text;
  const lines = [convert(c.text), convert(c.secondary)].filter((line, i) => i === 0 || line.trim());
  if (!lines[0].trim()) throw Error('Enter a brand name to create your text logo.');
  const coverage = checkCoverage(lines.join(' '), font);
  if (coverage.missing.length || coverage.complex) throw Error('This font does not support some characters or script shaping. Try another font or upload outlined SVG text.');
  const records = [];
  lines.forEach((line, row) => {
    const size = c.fontSize * (row ? .4 : 1), advance = [...line].reduce((n, char) => n + font.data.glyphs[char].ha * size / font.data.resolution + c.spacing, -c.spacing);
    let x = c.align === 'left' ? 0 : c.align === 'right' ? -advance : -advance / 2;
    for (const char of line) {
      for (const shape of font.generateShapes(char, size)) records.push({shape, color: c.front, opacity: 1, x, y: row ? -c.fontSize * .8 : 0});
      x += font.data.glyphs[char].ha * size / font.data.resolution + c.spacing;
    }
  });
  return records;
}
export function normalization(records, segments = 10) {
  const box = new T.Box2(); let count = 0;
  for (const r of records) {
    const sampled = r.shape.extractPoints(segments);
    count += sampled.shape.length + sampled.holes.reduce((n, h) => n + h.length, 0);
    if (count > 18000) throw Error('Too many outline points. Simplify artwork or reduce curve resolution.');
    for (const p of sampled.shape) box.expandByPoint(new T.Vector2(p.x + (r.x || 0), p.y + (r.y || 0)));
  }
  const size = box.getSize(new T.Vector2()), scale = 3 / Math.max(size.x, size.y), center = box.getCenter(new T.Vector2());
  if (!Number.isFinite(scale) || scale <= 0 || scale > 1e8) throw Error('The artwork has no usable area.');
  return {scale, center};
}
export async function buildLogo(c) {
  const records = c.mode === 'text' ? await textShapes(c) : parseSVG(c.svg);
  if (records.length > 200) throw Error('Use fewer letters or shapes. The editor supports at most 200 separate shapes.');
  const {scale, center} = normalization(records, c.curveSegments), parts = []; let triangles = 0;
  try {
    for (const [index, r] of records.entries()) {
      const geometry = new T.ExtrudeGeometry(r.shape, {depth: c.depth / scale, bevelEnabled: c.bevelEnabled && c.bevelSize > 0, bevelSize: c.bevelSize / scale, bevelThickness: c.bevelThickness / scale, bevelSegments: c.bevelSegments, curveSegments: c.curveSegments, steps: 1});
      parts.push({geometry, color: r.color, opacity: r.opacity, index});
      geometry.translate((r.x || 0) - center.x, (r.y || 0) - center.y, -c.depth / scale / 2);
      geometry.scale(scale, scale, scale);
      if (c.mode !== 'text') geometry.rotateX(Math.PI);
      // Separate outward front/back caps while retaining side/bevel groups.
      const groups = geometry.groups.slice(), position = geometry.attributes.position, normal = geometry.attributes.normal;
      geometry.clearGroups();
      for (const g of groups) {
        let start = g.start, previous = -1;
        for (let i = g.start; i < g.start + g.count; i += 3) {
          const material = g.materialIndex === 1 ? 1 : normal.getZ(i) > 0 ? 0 : 2;
          if (previous !== material && previous !== -1) { geometry.addGroup(start, i - start, previous); start = i; }
          previous = material;
        }
        if (previous !== -1) geometry.addGroup(start, g.start + g.count - start, previous);
      }
      triangles += position.count / 3;
      if (triangles > 250000 || !position.array.every(Number.isFinite)) throw Error('Geometry exceeds the safe 250,000 triangle limit or contains invalid coordinates. Reduce detail.');
      geometry.computeBoundingBox();
    }
    return {parts, triangles};
  } catch (error) { parts.forEach(p => p.geometry.dispose()); throw error; }
}
export function geometryKey(c) { return JSON.stringify([c.mode === 'text' ? [c.text, c.secondary, c.font, c.fontSize, c.spacing, c.align, c.letterCase] : c.svg, c.depth, c.bevelEnabled, c.bevelSize, c.bevelThickness, c.bevelSegments, c.curveSegments]); }
