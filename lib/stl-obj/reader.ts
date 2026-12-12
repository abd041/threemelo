// Independent Wavefront reader: no exporter or STL parser imports.
// Retains Float64 coordinates and face order, including degenerate triangles.
export function readOBJ(text: string) {
  let count = 0,
    normals = 0,
    faces = 0;
  for (const m of text.matchAll(/[^\r\n]+/g)) {
    if (m[0].startsWith('v ')) count++;
    if (m[0].startsWith('vn ')) normals++;
    if (m[0].startsWith('f ')) faces++;
  }
  const vertices = new Float64Array(count * 3),
    normalData = new Float64Array(normals * 3),
    positions = new Float64Array(faces * 9),
    faceNormals = new Float32Array(normals ? faces * 9 : 0);
  let vi = 0,
    ni = 0,
    fi = 0;
  for (const m of text.matchAll(/[^\r\n]+/g)) {
    const line = m[0].trim();
    if (!line || line.startsWith('#')) continue;
    const [kind, ...args] = line.split(/\s+/);
    if (kind === 'v' || kind === 'vn') {
      if (
        args.length !== 3 ||
        args.some(
          (v) => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(v) || !Number.isFinite(Number(v)),
        )
      )
        throw Error('OBJ verification: invalid numeric record.');
      const a = args.map(Number);
      if (kind === 'v') {
        vertices.set(a, vi * 3);
        vi++;
      } else {
        if (Math.abs(Math.hypot(...a) - 1) > 1e-6)
          throw Error('OBJ verification: normal is not a unit vector.');
        normalData.set(a, ni * 3);
        ni++;
      }
    } else if (kind === 'f') {
      if (args.length !== 3) throw Error('OBJ verification: expected triangle.');
      args.forEach((ref, j) => {
        if (!/^[1-9]\d*(?:\/\/[1-9]\d*)?$/.test(ref)) throw Error('OBJ verification: invalid face syntax.');
        const [v, , n] = ref.split('/').map(Number);
        if (!Number.isSafeInteger(v) || v > vi) throw Error('OBJ verification: vertex index out of range.');
        positions.set(vertices.subarray((v - 1) * 3, v * 3), fi * 9 + j * 3);
        if (n !== undefined) {
          if (!Number.isSafeInteger(n) || n > ni) throw Error('OBJ verification: normal index out of range.');
          faceNormals.set(normalData.subarray((n - 1) * 3, n * 3), fi * 9 + j * 3);
        }
      });
      fi++;
    } else if (!['o', 'g', 's'].includes(kind)) throw Error('OBJ verification: unsupported record.');
  }
  if (vi !== count || ni !== normals || fi !== faces)
    throw Error('OBJ verification: unexpected record layout.');
  if (!faces || !count) throw Error('OBJ verification: empty geometry.');
  return { positions, normals: faceNormals, vertices: count, triangles: faces };
}
