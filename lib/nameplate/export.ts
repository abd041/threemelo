import {zipSync} from 'three/addons/libs/fflate.module.js';
import {exportGeometry,identity} from '../stl/geometry.ts';
import {validateMesh} from './validation.ts';
import type {Model,Body} from './geometry.ts';
const xml=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const strToU8=(s:string)=>new TextEncoder().encode(s);
function checked(model:Model){if(!model.validation.passed||model.overlapVolume>model.overlapTolerance||!validateMesh(model.unified).passed||model.bodies.some(b=>!validateMesh(b.positions).passed))throw Error('Export blocked: geometry validation failed.');}
function indexed(body:Body){const points:number[]=[],indices:number[]=[],map=new Map<string,number>();const p=body.positions;for(let i=0;i<p.length;i+=3){const key=`${p[i]},${p[i+1]},${p[i+2]}`;let id=map.get(key);if(id===undefined){id=points.length/3;map.set(key,id);points.push(p[i],p[i+1],p[i+2]);}indices.push(id);}return {points,indices};}
export async function exportModel(model:Model,format:'stl'|'zip'|'3mf'|'glb'):Promise<Blob>{
 checked(model);
 if(format==='stl')return exportGeometry(model.unified,identity(),'stl');
 if(format==='zip'){
  const files:Record<string,Uint8Array>={};for(const b of model.bodies)files[b.name+'.stl']=new Uint8Array(await exportGeometry(b.positions,identity(),'stl').arrayBuffer());
  files['README.txt']=strToU8('ThreeMelo nameplate — millimeters, Z up.\nAll parts retain the same assembly origin. Import together as parts of one object for multicolor slicing.\nFor separate printing, arrange and ground each part in your slicer. Letters and dots may be separate pieces.\nColors are not stored in STL. Use the 3MF for color references. Test insert/slot clearance with a sample.\nTopology checks do not guarantee print success. Review layer paths, supports and bed placement.\n');
  return new Blob([new Uint8Array(zipSync(files))],{type:'application/zip'});
 }
 if(format==='3mf'){
  const objects=model.bodies.map((b,i)=>{const {points,indices}=indexed(b);let vertices='',triangles='';for(let j=0;j<points.length;j+=3)vertices+=`<vertex x="${points[j]}" y="${points[j+1]}" z="${points[j+2]}"/>`;for(let j=0;j<indices.length;j+=3)triangles+=`<triangle v1="${indices[j]}" v2="${indices[j+1]}" v3="${indices[j+2]}"/>`;return `<object id="${i+2}" type="model" name="${xml(b.name)}" pid="1" pindex="${i}"><mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh></object>`;}).join('');
  const assembly=model.bodies.length+2;
  const modelXML=`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Application">ThreeMelo</metadata><resources><basematerials id="1">${model.bodies.map(b=>`<base name="${xml(b.name)}" displaycolor="${b.color.toUpperCase()}FF"/>`).join('')}</basematerials>${objects}<object id="${assembly}" type="model" name="Nameplate assembly"><components>${model.bodies.map((_,i)=>`<component objectid="${i+2}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>`).join('')}</components></object></resources><build><item objectid="${assembly}"/></build></model>`;
  return new Blob([new Uint8Array(zipSync({'[Content_Types].xml':strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),'_rels/.rels':strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),'3D/3dmodel.model':strToU8(modelXML)}))],{type:'model/3mf'});
 }
 // Standard glTF 2.0: explicit mm-to-meter node scale; no scene helpers in output.
 const chunks:Uint8Array[]=[],views:{buffer:number;byteOffset:number;byteLength:number;target:number}[]=[],accessors:object[]=[],meshes:object[]=[],nodes:object[]=[];let offset=0;
 for(const [i,b] of model.bodies.entries()){
  const bytes=new Uint8Array(b.positions.buffer,b.positions.byteOffset,b.positions.byteLength);chunks.push(bytes);views.push({buffer:0,byteOffset:offset,byteLength:bytes.length,target:34962});offset+=bytes.length;
  accessors.push({bufferView:i,componentType:5126,count:b.positions.length/3,type:'VEC3',min:b.validation.min,max:b.validation.max});meshes.push({name:b.name,primitives:[{attributes:{POSITION:i},material:i,mode:4}]});nodes.push({name:b.name,mesh:i,scale:[.001,.001,.001]});
 }
 const json={asset:{version:'2.0',generator:'ThreeMelo'},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,materials:model.bodies.map(b=>({name:b.name,pbrMetallicRoughness:{baseColorFactor:[1,3,5].map(i=>{const s=parseInt(b.color.slice(i,i+2),16)/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;}).concat(1),metallicFactor:0,roughnessFactor:.55}})),buffers:[{byteLength:offset}],bufferViews:views,accessors};
 const encoded=new TextEncoder().encode(JSON.stringify(json)),length=Math.ceil(encoded.length/4)*4,total=12+8+length+8+offset,out=new Uint8Array(total),v=new DataView(out.buffer);v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,total,true);v.setUint32(12,length,true);v.setUint32(16,0x4e4f534a,true);out.fill(32,20,20+length);out.set(encoded,20);v.setUint32(20+length,offset,true);v.setUint32(24+length,0x004e4942,true);let at=28+length;for(const bytes of chunks){out.set(bytes,at);at+=bytes.length;}return new Blob([out],{type:'model/gltf-binary'});
}
