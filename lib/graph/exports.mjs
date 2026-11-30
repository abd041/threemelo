import * as T from 'three';
import {geometryFor,colorGeometry,disposeObject} from './render-geometry.mjs';
/** Mesh exports intentionally omit curves, points, guides and display-only axis scaling. */
export async function exportMesh(entries,format) {
  const group=new T.Group();
  for(const {graph,result}of entries)if(graph.visible&&result?.kind==='mesh') {
    const geometry=geometryFor(result);colorGeometry(geometry,result,graph);
    const material=new T.MeshStandardMaterial({vertexColors:format==='glb',color:format==='glb'?'#ffffff':graph.color,side:T.DoubleSide,opacity:graph.opacity,transparent:graph.opacity<1});
    const mesh=new T.Mesh(geometry,material);mesh.name=graph.name.replace(/[^a-zA-Z0-9 _-]/g,'').slice(0,60)||'Surface';group.add(mesh);
  }
  if(!group.children.length)throw Error('Plot a visible surface before exporting a mesh. Curves and points have no surface triangles.');
  group.updateMatrixWorld(true);
  try {
    if(format==='obj'){const {OBJExporter}=await import('three/addons/exporters/OBJExporter.js');return new Blob(['# ThreeMelo: mathematical XYZ, Z up; sampled surfaces\n'+new OBJExporter().parse(group)],{type:'text/plain'});}
    if(format==='stl'){const {STLExporter}=await import('three/addons/exporters/STLExporter.js');return new Blob([new STLExporter().parse(group,{binary:true})],{type:'application/octet-stream'});}
    if(format==='glb'){const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js');return new Blob([await new GLTFExporter().parseAsync(group,{binary:true})],{type:'model/gltf-binary'});}
    throw Error('Unsupported export format.');
  } finally {disposeObject(group);}
}
