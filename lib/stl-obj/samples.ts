import {
  BoxGeometry,
  SphereGeometry,
  CylinderGeometry,
  TorusGeometry,
  TorusKnotGeometry,
  Shape,
  ExtrudeGeometry,
} from 'three';
import type { BufferGeometry } from 'three';
export const sampleNames = ['Cube', 'Sphere', 'Cylinder', 'Torus', 'Bracket', 'Knot'] as const;
export function sampleFile(name: string) {
  let g: BufferGeometry;
  if (name === 'Sphere') g = new SphereGeometry(5, 32, 20);
  else if (name === 'Cylinder') g = new CylinderGeometry(5, 5, 10, 32);
  else if (name === 'Torus') g = new TorusGeometry(8, 2, 16, 40);
  else if (name === 'Knot') g = new TorusKnotGeometry(8, 2, 96, 12);
  else if (name === 'Bracket') {
    const s = new Shape();
    s.moveTo(0, 0);
    for (const [x, y] of [
      [20, 0],
      [20, 4],
      [4, 4],
      [4, 20],
      [0, 20],
    ])
      s.lineTo(x, y);
    s.closePath();
    g = new ExtrudeGeometry(s, { depth: 4, bevelEnabled: false, steps: 1 });
  } else g = new BoxGeometry(10, 10, 10);
  if (g.index) {
    const old = g;
    g = g.toNonIndexed();
    old.dispose();
  }
  const p = g.getAttribute('position'),
    n = g.getAttribute('normal');
  if (name === 'Cube') {
    let text = 'solid cube\n';
    for (let i = 0; i < p.count; i += 3) {
      text += 'facet normal ' + [n.getX(i), n.getY(i), n.getZ(i)].join(' ') + '\nouter loop\n';
      for (let j = 0; j < 3; j++)
        text += 'vertex ' + [p.getX(i + j), p.getY(i + j), p.getZ(i + j)].join(' ') + '\n';
      text += 'endloop\nendfacet\n';
    }
    g.dispose();
    return new File([text + 'endsolid cube\n'], 'sample-cube.stl', { type: 'model/stl' });
  }
  const buffer = new ArrayBuffer(84 + (p.count / 3) * 50),
    v = new DataView(buffer);
  v.setUint32(80, p.count / 3, true);
  for (let i = 0; i < p.count; i += 3) {
    for (let j = 0; j < 3; j++) v.setFloat32(84 + (i / 3) * 50 + j * 4, n.getComponent(i, j), true);
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 3; k++)
        v.setFloat32(96 + (i / 3) * 50 + j * 12 + k * 4, p.getComponent(i + j, k), true);
  }
  g.dispose();
  return new File([buffer], 'sample-' + name.toLowerCase() + '.stl', { type: 'model/stl' });
}
