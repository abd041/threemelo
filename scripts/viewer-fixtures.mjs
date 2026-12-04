import fs from 'node:fs';
import * as T from 'three';
import {STLExporter} from 'three/addons/exporters/STLExporter.js';
import {OBJExporter} from 'three/addons/exporters/OBJExporter.js';
const dir='.audit/viewer/fixtures';fs.mkdirSync(dir,{recursive:true});const mesh=new T.Mesh(new T.BoxGeometry(20,20,20),new T.MeshStandardMaterial());mesh.name='Reference cube';mesh.updateMatrixWorld(true);fs.writeFileSync(dir+'/cube.stl',Buffer.from(new STLExporter().parse(mesh,{binary:true}).buffer));fs.writeFileSync(dir+'/cube.obj',new OBJExporter().parse(mesh));
const geometry=mesh.geometry,parts=[],views=[],accessors=[];let offset=0;for(const [key,type,componentType]of [['position','VEC3',5126],['normal','VEC3',5126],['uv','VEC2',5126],['index','SCALAR',5123]]){const a=key==='index'?geometry.index:geometry.attributes[key],bytes=Buffer.from(a.array.buffer);parts.push(bytes);views.push({buffer:0,byteOffset:offset,byteLength:bytes.length});accessors.push({bufferView:views.length-1,componentType,count:a.count,type,...key==='position'?{min:[-10,-10,-10],max:[10,10,10]}:{}});offset+=bytes.length;const padding=(4-offset%4)%4;if(padding){parts.push(Buffer.alloc(padding));offset+=padding;}}
const bin=Buffer.concat(parts),json={asset:{version:'2.0',generator:'ThreeMelo deterministic QA fixture'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:'Reference cube',mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2},indices:3,material:0}]}],materials:[{pbrMetallicRoughness:{baseColorFactor:[.5,.3,.8,1],metallicFactor:0,roughnessFactor:.5}}],buffers:[{byteLength:bin.length,uri:'cube.bin'}],bufferViews:views,accessors};fs.writeFileSync(dir+'/cube.bin',bin);fs.writeFileSync(dir+'/cube.gltf',JSON.stringify(json));
export function glb(doc,binary){doc=structuredClone(doc);delete doc.buffers[0].uri;const raw=Buffer.from(JSON.stringify(doc)),text=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]),header=Buffer.alloc(20),chunk=Buffer.alloc(8);header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(28+text.length+binary.length,8);header.writeUInt32LE(text.length,12);header.writeUInt32LE(0x4e4f534a,16);chunk.writeUInt32LE(binary.length);chunk.writeUInt32LE(0x004e4942,4);return Buffer.concat([header,text,chunk,binary]);}fs.writeFileSync(dir+'/cube.glb',glb(json,bin));
fs.writeFileSync(dir+'/triangle.fbx',`; FBX 7.4.0 project file
FBXHeaderExtension:  {
\tFBXHeaderVersion: 1003
\tFBXVersion: 7400
}
GlobalSettings:  {
\tVersion: 1000
\tProperties70:  {
\t\tP: "UpAxis", "int", "Integer", "",1
\t\tP: "UpAxisSign", "int", "Integer", "",1
\t\tP: "UnitScaleFactor", "double", "Number", "",1
\t}
}
Objects:  {
\tGeometry: 1000, "Geometry::Triangle", "Mesh" {
\t\tVertices: *9 {
\t\t\ta: 0,0,0,20,0,0,0,20,0
\t\t}
\t\tPolygonVertexIndex: *3 {
\t\t\ta: 0,1,-3
\t\t}
\t}
\tModel: 2000, "Model::Triangle", "Mesh" {
\t\tVersion: 232
\t\tProperties70:  {
\t\t\tP: "Lcl Translation", "Lcl Translation", "", "A",0,0,0
\t\t\tP: "Lcl Rotation", "Lcl Rotation", "", "A",0,0,0
\t\t\tP: "Lcl Scaling", "Lcl Scaling", "", "A",1,1,1
\t\t}
\t\tShading: T
\t\tCulling: "CullingOff"
\t}
}
Connections:  {
\tC: "OO",1000,2000
\tC: "OO",2000,0
}
`);
console.log('Viewer fixtures generated in '+dir);
