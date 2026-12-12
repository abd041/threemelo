import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
const mode = process.argv[2] || 'new';
const count = Number(process.argv[3] || 1000000),
  buffer = new ArrayBuffer(84 + count * 50),
  view = new DataView(buffer);
view.setUint32(80, count, true);
for (let i = 0; i < count; i++) {
  const x = i % 1000,
    y = Math.floor(i / 1000),
    p = [x, y, 0, x + 1, y, 0, x, y + 1, 0];
  for (let j = 0; j < 9; j++) view.setFloat32(96 + i * 50 + j * 4, p[j], true);
}
const module = await import(
  mode === 'old' ? '../.audit/stl-to-obj/baseline-engine.mjs' : '../lib/stl-to-obj.mjs'
);
const start = performance.now(),
  r = module.convertSTL(buffer);
const elapsed = performance.now() - start,
  report = {
    mode,
    count,
    inputBytes: buffer.byteLength,
    outputBytes: Buffer.byteLength(r.text),
    durationMs: elapsed,
    triangles: r.triangles,
    vertices: r.vertices,
    area: r.output?.area,
    verified: r.verification?.passed ?? false,
    maxError: r.verification?.maxError,
    peakRssMiB: process.resourceUsage().maxRSS / 1024,
  };
fs.writeFileSync('.audit/stl-to-obj/benchmark-' + mode + '.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report));
