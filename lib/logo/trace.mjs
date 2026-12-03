// Bounded bitmap contour tracing. No external services or image DOM insertion.
export function traceRaster(rgba, width, height, options = {}) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > 262144 || rgba.length !== width * height * 4) throw Error('Trace input exceeds 512 × 512 pixels.');
  const threshold = Math.max(0, Math.min(255, Number(options.threshold) || 128)), noise = Math.max(0, Math.min(100, Number(options.noise) || 0));
  let mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) {
    const p = i * 4, alpha = rgba[p + 3], light = rgba[p] * .2126 + rgba[p + 1] * .7152 + rgba[p + 2] * .0722;
    mask[i] = alpha > 32 && (options.silhouette || (options.invert ? light > threshold : light < threshold)) ? 1 : 0;
  }
  if (options.smoothing) {
    const smooth = mask.slice();
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
      let sum = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += mask[(y + dy) * width + x + dx];
      smooth[y * width + x] = sum >= 5 ? 1 : 0;
    }
    mask = smooth;
  }
  // Remove small foreground components before creating boundaries.
  const seen = new Uint8Array(mask.length), queue = new Int32Array(mask.length);
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || seen[i]) continue;
    let start = 0, end = 1; queue[0] = i; seen[i] = 1;
    while (start < end) {
      const p = queue[start++], x = p % width;
      for (const n of [x ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]) if (n >= 0 && n < mask.length && mask[n] && !seen[n]) { seen[n] = 1; queue[end++] = n; }
    }
    if (end <= noise) for (let j = 0; j < end; j++) mask[queue[j]] = 0;
  }
  const edges = new Map(), stride = width + 1;
  const add = (a, b) => { if (!edges.has(a)) edges.set(a, []); edges.get(a).push(b); };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!mask[y * width + x]) continue;
    const a = y * stride + x;
    if (!y || !mask[(y - 1) * width + x]) add(a, a + 1);
    if (x === width - 1 || !mask[y * width + x + 1]) add(a + 1, a + stride + 1);
    if (y === height - 1 || !mask[(y + 1) * width + x]) add(a + stride + 1, a + stride);
    if (!x || !mask[y * width + x - 1]) add(a + stride, a);
  }
  const loops = []; let vertices = 0;
  while (edges.size) {
    const first = edges.keys().next().value, points = []; let at = first, budget = width * height * 4;
    do {
      points.push([at % stride, Math.floor(at / stride)]);
      const next = edges.get(at); if (!next?.length || --budget <= 0) throw Error('Could not close this outline. Try smoothing or lower detail.');
      const value = next.pop(); if (!next.length) edges.delete(at); at = value;
    } while (at !== first);
    const cleaned = points.filter((p, i) => { const a = points[(i + points.length - 1) % points.length], b = points[(i + 1) % points.length]; return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]); });
    if (cleaned.length >= 3) { vertices += cleaned.length; loops.push(cleaned); }
    if (loops.length > 180 || vertices > 6000) throw Error('Too many image details. Increase noise removal or lower tracing detail. Simple logos work best.');
  }
  if (!loops.length) throw Error('No silhouette found. Adjust threshold, invert, or use a higher-contrast logo.');
  const d = loops.map(points => `M${points.map(p => p.join(' ')).join('L')}Z`).join(' ');
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><path fill="#a78bfa" fill-rule="evenodd" d="${d}"/></svg>`, contours: loops.length, vertices, mask };
}
