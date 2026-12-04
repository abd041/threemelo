import * as T from 'three';
import {MAX_TRIANGLES,MAX_MESHES,MAX_OBJECTS} from './validation.ts';
import type {Vec3,Transform,Sample} from './config.ts';
export type NodeInfo={id:string;name:string;type:string;parent:string|null;children:string[];visible:boolean;mesh:boolean;vertices:number;triangles:number;materials:string[]};
export type Info={objects:number;meshes:number;vertices:number;triangles:number;materials:number;textures:number;animations:number;dimensions:Vec3;min:Vec3;max:Vec3;nodes:NodeInfo[]};
export function visible(o:T.Object3D){let n:T.Object3D|null=o;while(n){if(!n.visible)return false;n=n.parent;}return true;}
export function disposeTree(root:T.Object3D){const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>(),ts=new Set<T.Texture>();root.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Line||o instanceof T.Points){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);for(const value of Object.values(m))if(value instanceof T.Texture)ts.add(value);}}});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());ts.forEach(t=>{t.dispose();if(t.image&&typeof t.image.close==='function')t.image.close();});root.clear();}
export function inspect(root:T.Object3D,clips:T.AnimationClip[]=[]):Info{
  root.updateMatrixWorld(true);const nodes:NodeInfo[]=[],materials=new Set<T.Material>(),textures=new Set<T.Texture>();let meshes=0,vertices=0,triangles=0;
  root.traverse(o=>{const mesh=o instanceof T.Mesh;if((o as T.InstancedMesh).isInstancedMesh)throw Error('Expand instanced meshes before importing.');let v=0,t=0;
    if(mesh){const p=o.geometry.attributes.position;if(!p||p.itemSize<3)throw Error('Mesh is missing XYZ coordinates.');v=p.count;t=(o.geometry.index?.count??p.count)/3;if(!Number.isInteger(t)||!t)throw Error('Expected complete triangle meshes.');vertices+=v;triangles+=t;meshes++;
      if(meshes>MAX_MESHES||triangles>MAX_TRIANGLES||vertices>3000000)throw Error('Model exceeds 2,500 meshes, 1 million triangles or 3 million stored vertices.');
      for(let i=0;i<p.count;i++)if(![p.getX(i),p.getY(i),p.getZ(i)].every(n=>Number.isFinite(n)&&Math.abs(n)<=1e9))throw Error('Invalid or excessive vertex coordinates.');
      const index=o.geometry.index;if(index)for(let i=0;i<index.count;i++)if(index.getX(i)>=p.count)throw Error('Mesh has out-of-range triangle indices.');
      for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);for(const item of Object.values(m))if(item instanceof T.Texture)textures.add(item);}
    }
    nodes.push({id:o.uuid,name:(o.name|| (mesh?'Unnamed mesh':o.type)).slice(0,160),type:o.type,parent:o===root?null:o.parent?.uuid??null,children:o.children.map(c=>c.uuid),visible:o.visible,mesh,vertices:v,triangles:t,materials:mesh?(Array.isArray(o.material)?o.material:[o.material]).map(m=>m.name||m.type):[]});if(nodes.length>MAX_OBJECTS)throw Error('Scene exceeds 10,000 objects.');
  });
  if(!meshes)throw Error('The file contains no triangle meshes.');
  const box=worldBounds(root);return {objects:nodes.length,meshes,vertices,triangles,materials:materials.size,textures:textures.size,animations:clips.length,dimensions:box.getSize(new T.Vector3()).toArray() as Vec3,min:box.min.toArray() as Vec3,max:box.max.toArray() as Vec3,nodes};
}
export function worldBounds(root:T.Object3D,onlyVisible=false){root.updateWorldMatrix(true,true);const box=new T.Box3(),v=new T.Vector3();root.traverse(o=>{if(o instanceof T.Mesh&&(!onlyVisible||visible(o))){const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);if(!v.toArray().every(Number.isFinite))throw Error('Transformed geometry is invalid.');box.expandByPoint(v);}}});if(box.isEmpty())throw Error('No visible mesh geometry.');return box;}
export type AnalysisMesh={positions:Float32Array;min:Vec3;max:Vec3;name:string};
export function analysisSnapshot(root:T.Object3D):AnalysisMesh[]{root.updateWorldMatrix(true,true);const result:AnalysisMesh[]=[];root.traverse(o=>{if(!(o instanceof T.Mesh)||!visible(o))return;const box=worldBounds(o),center=box.getCenter(new T.Vector3()),p=o.geometry.attributes.position,index=o.geometry.index,count=index?.count??p.count,positions=new Float32Array(count*3),v=new T.Vector3();
    for(let i=0;i<count;i++){o.getVertexPosition(index?index.getX(i):i,v).applyMatrix4(o.matrixWorld).sub(center);positions.set(v.toArray(),i*3);}result.push({positions,min:box.min.toArray() as Vec3,max:box.max.toArray() as Vec3,name:o.name||'Mesh'});});return result;}
export function applyTransform(root:T.Object3D,t:Transform){root.scale.fromArray(t.scale);root.rotation.set(...t.rotation.map(T.MathUtils.degToRad) as Vec3);root.position.fromArray(t.position);root.updateMatrixWorld(true);}
export function bakedMesh(mesh:T.Mesh){const p=mesh.geometry.attributes.position,index=mesh.geometry.index,count=index?.count??p.count,out=new Float32Array(count*3),v=new T.Vector3();for(let i=0;i<count;i++){mesh.getVertexPosition(index?index.getX(i):i,v).applyMatrix4(mesh.matrixWorld);out.set(v.toArray(),i*3);}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(out,3));for(const key of ['uv','uv1','color']){const source=mesh.geometry.getAttribute(key);if(!source)continue;const values=new Float32Array(count*source.itemSize);for(let i=0;i<count;i++){const at=index?index.getX(i):i;for(let j=0;j<source.itemSize;j++)values[i*source.itemSize+j]=source.getComponent(at,j);}g.setAttribute(key,new T.BufferAttribute(values,source.itemSize));}for(const group of mesh.geometry.groups)g.addGroup(group.start,group.count,group.materialIndex);g.computeVertexNormals();return g;}
export function makeSample(id:Sample){const root=new T.Group();root.name='ThreeMelo '+id;const clips:T.AnimationClip[]=[];
  function mesh(name:string,g:T.BufferGeometry,color:string,pos:Vec3=[0,0,0]){const m=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.5,metalness:.18}));m.name=name;m.position.fromArray(pos);root.add(m);return m;}
  if(id==='cube')mesh('20 unit reference cube',new T.BoxGeometry(20,20,20),'#a78bfa');
  if(id==='mechanical'){
    mesh('Base plate',new T.BoxGeometry(40,5,25),'#8995a8',[0,0,0]);mesh('Upright',new T.BoxGeometry(5,25,25),'#a78bfa',[-17.5,15,0]);
    for(const x of [-11,11])for(const z of [-7,7])mesh('Bolt '+x+' '+z,new T.CylinderGeometry(2.5,2.5,3,16),'#d4dbe7',[x,4,z]);
  }
  if(id==='complex')mesh('Sculptural knot',new T.TorusKnotGeometry(12,3.8,240,32),'#9bc8c3');
  if(id==='textured'){
    const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d')!;x.fillStyle='#ede7da';x.fillRect(0,0,512,512);x.fillStyle='#244544';x.fillRect(32,32,448,448);x.strokeStyle='#c9a967';x.lineWidth=3;for(let i=0;i<12;i++){x.beginPath();x.arc(256,260,30+i*13,0,Math.PI*2);x.stroke();}x.fillStyle='#fff6dc';x.font='bold 55px sans-serif';x.fillText('FORM',60,120);x.font='22px sans-serif';x.fillText('THREEMELO / SAMPLE',60,438);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;mesh('Textured display block',new T.BoxGeometry(24,28,16),'#ffffff').material.map=map;
  }
  if(id==='animated'){
    mesh('Pedestal',new T.CylinderGeometry(11,13,4,32),'#67758c',[0,-11,0]);const rotor=new T.Group();rotor.name='Rotor';root.add(rotor);
    const hub=new T.Mesh(new T.SphereGeometry(3,24,16),new T.MeshStandardMaterial({color:'#f1d68b',metalness:.5,roughness:.3}));hub.name='Hub';rotor.add(hub);
    for(let i=0;i<3;i++){const blade=new T.Mesh(new T.BoxGeometry(17,2,4),new T.MeshStandardMaterial({color:'#a78bfa',roughness:.4}));blade.name='Blade '+(i+1);const pivot=new T.Group();pivot.rotation.y=i*Math.PI*2/3;blade.position.x=8;pivot.add(blade);rotor.add(pivot);}
    const values=[0,Math.PI/2,Math.PI,Math.PI*1.5,Math.PI*2].flatMap(angle=>new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle).toArray());clips.push(new T.AnimationClip('Rotor revolution',4,[new T.QuaternionKeyframeTrack('Rotor.quaternion',[0,1,2,3,4],values)]));
  }
  return {root,clips};
}
