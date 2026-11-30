import * as T from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
export function geometryFor(result) {
  let geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(result.positions,3));
  if(result.indices.length) geometry.setIndex(new T.BufferAttribute(result.indices,1));
  if(result.kind==='mesh') {
    // Weld coincident periodic seams and poles before averaging normals.
    geometry.computeBoundingBox();const size=geometry.boundingBox.getSize(new T.Vector3());
    const welded=mergeVertices(geometry,Math.max(Number.EPSILON,Math.max(size.x,size.y,size.z)*1e-7));geometry.dispose();geometry=welded;geometry.computeVertexNormals();
  }
  geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
}
export function colorGeometry(geometry,result,graph) {
  const position=geometry.getAttribute('position'),colors=new Float32Array(position.count*3),base=new T.Color(graph.color),high=new T.Color('#fde68a');
  const span=result.max[2]-result.min[2]||1,color=new T.Color();
  for(let i=0;i<position.count;i++){color.copy(base);if(graph.gradient) color.lerp(high,(position.getZ(i)-result.min[2])/span*.8);color.toArray(colors,i*3);}
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
}
export function disposeObject(object) {
  object.traverse(child=>{child.geometry?.dispose();for(const material of child.material?(Array.isArray(child.material)?child.material:[child.material]):[]){material.map?.dispose();material.dispose();}});
}
