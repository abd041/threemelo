import { MAX_BYTES, MAX_TRIANGLES } from './settings.ts';
export type Parsed = { positions: Float64Array; normals: Float64Array; format: 'Binary' | 'ASCII' };
const valid = (n: number) => {
  if (!Number.isFinite(n) || Math.abs(n) > 1e100)
    throw Error(
      'Coordinates must be finite and no larger than 1e100. Export a valid mesh at a smaller coordinate scale.',
    );
  return n;
};
export function parseSTL(buffer: ArrayBuffer): Parsed {
  if (!buffer.byteLength) throw Error('The STL file is empty. Export a triangle mesh and try again.');
  if (buffer.byteLength > MAX_BYTES) throw Error('Maximum STL file size is 50 MiB (52,428,800 bytes).');
  if (buffer.byteLength >= 84) {
    const v = new DataView(buffer),
      n = v.getUint32(80, true);
    if (84 + n * 50 === buffer.byteLength) {
      if (!n || n > MAX_TRIANGLES) throw Error('STL must contain 1 to 1,000,000 triangles.');
      const p = new Float64Array(n * 9),
        normals = new Float64Array(n * 3);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < 9; j++) p[i * 9 + j] = valid(v.getFloat32(96 + i * 50 + j * 4, true));
        for (let j = 0; j < 3; j++) normals[i * 3 + j] = v.getFloat32(84 + i * 50 + j * 4, true);
      }
      return { positions: p, normals, format: 'Binary' };
    }
  }
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer).trim();
  } catch {
    throw Error('Invalid binary STL: file length does not match its triangle count.');
  }
  if (!/^solid(?:\s|$)/i.test(text) || text.includes('\0'))
    throw Error('Invalid or truncated STL: the binary byte length must match its triangle count.');
  const num = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?',
    normal = '(?:' + num + '|[+-]?(?:NaN|Infinity))';
  const facet = new RegExp(
    'facet\\s+normal\\s+(' +
      normal +
      ')\\s+(' +
      normal +
      ')\\s+(' +
      normal +
      ')\\s+outer\\s+loop\\s+vertex\\s+(' +
      num +
      ')\\s+(' +
      num +
      ')\\s+(' +
      num +
      ')\\s+vertex\\s+(' +
      num +
      ')\\s+(' +
      num +
      ')\\s+(' +
      num +
      ')\\s+vertex\\s+(' +
      num +
      ')\\s+(' +
      num +
      ')\\s+(' +
      num +
      ')\\s+endloop\\s+endfacet\\b',
    'iy',
  );
  let total = 0,
    p = new Float64Array(0),
    normals = new Float64Array(0);
  for (let pass = 0; pass < 2; pass++) {
    let cursor = 0,
      count = 0;
    while (cursor < text.length) {
      const header = /solid\b[^\r\n]*(?:\r\n|\r|\n|$)/iy;
      header.lastIndex = cursor;
      if (!header.exec(text)) throw Error('Malformed ASCII STL: expected a solid header on its own line.');
      cursor = header.lastIndex;
      while (true) {
        while (cursor < text.length && /\s/.test(text[cursor])) cursor++;
        const end = /endsolid\b[^\r\n]*(?:\r\n|\r|\n|$)/iy;
        end.lastIndex = cursor;
        if (end.exec(text)) {
          cursor = end.lastIndex;
          break;
        }
        facet.lastIndex = cursor;
        const f = facet.exec(text);
        if (!f)
          throw Error(
            'Malformed ASCII STL: each facet needs a normal, three finite vertices, endloop and endfacet.',
          );
        if (++count > MAX_TRIANGLES) throw Error('Maximum one million triangles.');
        for (let j = 4; j <= 12; j++) {
          const value = valid(Number(f[j]));
          if (value === 0 && /[1-9]/.test(f[j].split(/[eE]/)[0]))
            throw Error('A coordinate is too small to represent. Rescale the STL before conversion.');
          if (pass) p[(count - 1) * 9 + j - 4] = value;
        }
        if (pass) for (let j = 1; j <= 3; j++) normals[(count - 1) * 3 + j - 1] = Number(f[j]);
        cursor = facet.lastIndex;
      }
      while (cursor < text.length && /\s/.test(text[cursor])) cursor++;
    }
    if (!count) throw Error('No triangles found in the STL.');
    if (!pass) {
      total = count;
      p = new Float64Array(total * 9);
      normals = new Float64Array(total * 3);
    }
  }
  return { positions: p, normals, format: 'ASCII' };
}
