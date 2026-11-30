// Compatibility entry point for the original calculator API.
export {compile} from './graph/parser.mjs';
import {makeGraph} from './graph/config.mjs';
import {generateGraph} from './graph/sampling.mjs';
export const presets={wave:{mode:'surface',z:'sin(x)*cos(y)',a:-6,b:6,c:-6,d:6},saddle:{mode:'surface',z:'(x^2-y^2)/4',a:-4,b:4,c:-4,d:4},sphere:{mode:'parametric',x:'sin(u)*cos(v)',y:'sin(u)*sin(v)',z:'cos(u)',a:0,b:Math.PI,c:0,d:2*Math.PI},torus:{mode:'parametric',x:'(2+0.7*cos(v))*cos(u)',y:'(2+0.7*cos(v))*sin(u)',z:'0.7*sin(v)',a:0,b:2*Math.PI,c:0,d:2*Math.PI}};
export function graphMesh(options) {
  const mesh=generateGraph(makeGraph(options)),positions=new Float32Array(mesh.indices.length*3);
  mesh.indices.forEach((index,i)=>positions.set(mesh.positions.subarray(index*3,index*3+3),i*3));
  return {...mesh,positions};
}
