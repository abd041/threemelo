import {assetPath} from '../gltf-utils.mjs';
export const MAX_BYTES=50*1024*1024,MAX_TRIANGLES=1000000,MAX_OBJECTS=10000,MAX_MESHES=2500;
export type Format='stl'|'obj'|'glb'|'gltf'|'fbx';
export function selectFiles<T extends {name:string;size:number}>(files:T[]){
  if(!files.length||files.length>256)throw Error('Select one model and up to 255 supporting files.');
  if(files.some(f=>!f.size))throw Error('A selected file is empty. Export it again and retry.');
  if(files.reduce((sum,f)=>sum+f.size,0)>MAX_BYTES)throw Error('Maximum combined size is 50 MiB (52,428,800 bytes).');
  const roots=files.filter(f=>/\.(stl|obj|glb|gltf|fbx)$/i.test(f.name));if(roots.length!==1)throw Error('Select exactly one STL, OBJ, GLB, GLTF or FBX model, together with its assets.');
  const root=roots[0],format=root.name.split('.').at(-1)!.toLowerCase() as Format,names=new Set<string>();
  for(const f of files){const key=f.name.replace(/\\/g,'/').split('/').at(-1)!.toLowerCase();if(names.has(key))throw Error('Duplicate asset names are ambiguous. Rename them before loading.');names.add(key);
    const allowed={stl:/^$/,obj:/\.(mtl|png|jpe?g|webp|bmp)$/i,glb:/\.(bin|png|jpe?g|webp|ktx2)$/i,gltf:/\.(bin|png|jpe?g|webp|ktx2)$/i,fbx:/\.(png|jpe?g|webp|bmp)$/i}[format];if(f!==root&&!allowed.test(f.name))throw Error('Unsupported supporting file. Supply only local model assets.');}
  if(files.filter(f=>/\.mtl$/i.test(f.name)).length>1)throw Error('Select at most one MTL file for an OBJ.');
  return {root,format};
}
export function safeAsset(uri:string){
  if(/^data:/i.test(uri)){if(!/^data:(?:application\/(?:octet-stream|gltf-buffer)|image\/(?:png|jpeg|webp|ktx2));base64,[A-Za-z0-9+/=\r\n]+$/i.test(uri)||uri.length>MAX_BYTES*1.4)throw Error('Unsupported or oversized embedded resource.');return uri;}
  return assetPath(uri);
}
// Deliberately separate from the older static-viewer validator: other viewers retain their existing contract.
export function gltfDocument(input:string|ArrayBuffer){
  let json:any,bin:Uint8Array|undefined;
  if(typeof input==='string'){if(input.length>MAX_BYTES)throw Error('glTF JSON exceeds the file limit.');try{json=JSON.parse(input);}catch{throw Error('Malformed glTF JSON.');}}
  else{
    if(input.byteLength<20||input.byteLength>MAX_BYTES)throw Error('Invalid GLB size.');const view=new DataView(input);
    if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||view.getUint32(8,true)!==input.byteLength)throw Error('Invalid or truncated GLB 2.0 header.');
    for(let at=12;at<input.byteLength;){if(at+8>input.byteLength)throw Error('Truncated GLB chunk.');const len=view.getUint32(at,true),type=view.getUint32(at+4,true);if(len%4||at+8+len>input.byteLength)throw Error('Invalid GLB chunk length.');if(at===12&&type!==0x4e4f534a)throw Error('GLB JSON must be the first chunk.');
      if(type===0x4e4f534a){if(json)throw Error('Duplicate GLB JSON.');try{json=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(input,at+8,len)));}catch{throw Error('Malformed GLB JSON.');}}
      if(type===0x004e4942){if(bin)throw Error('Duplicate GLB binary data.');bin=new Uint8Array(input,at+8,len);}at+=8+len;
    }
  }
  if(json?.asset?.version!=='2.0')throw Error('Only glTF 2.0 is supported.');
  for(const key of ['accessors','bufferViews','buffers','images','nodes','meshes','animations','skins','materials','textures'])if(json[key]!==undefined&&(!Array.isArray(json[key])||json[key].length>MAX_OBJECTS))throw Error('Invalid or excessive glTF '+key+'.');
  if((json.meshes?.length||0)>MAX_MESHES)throw Error('Maximum 2,500 meshes.');
  let declared=0;for(const a of json.accessors||[]){if(!Number.isSafeInteger(a.count)||a.count<0||a.count>MAX_TRIANGLES*3)throw Error('Accessor exceeds the geometry limit.');const components:Record<string,number>={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};if(!components[a.type]||![5120,5121,5122,5123,5125,5126].includes(a.componentType))throw Error('Invalid accessor type.');declared+=a.count*components[a.type]*4;if(declared>128*1024*1024)throw Error('Decoded geometry exceeds the safe budget.');}
  const required=json.extensionsRequired||[];if(!Array.isArray(required)||required.some((x:unknown)=>typeof x!=='string'))throw Error('Invalid glTF extension list.');
  const supported=new Set(['KHR_draco_mesh_compression','EXT_meshopt_compression','KHR_texture_basisu','KHR_materials_unlit','KHR_materials_clearcoat','KHR_materials_transmission','KHR_materials_ior','KHR_materials_specular','KHR_materials_sheen','KHR_materials_volume','KHR_materials_iridescence','KHR_materials_anisotropy','KHR_materials_emissive_strength','KHR_texture_transform','KHR_mesh_quantization','KHR_lights_punctual','EXT_texture_webp']);
  if(required.some((x:string)=>!supported.has(x)))throw Error('A required glTF extension is not supported: '+required.filter((x:string)=>!supported.has(x)).join(', '));
  if((json.extensionsUsed||[]).includes('EXT_mesh_gpu_instancing'))throw Error('GPU-instanced scenes are not supported. Expand instances before export.');
  for(const m of json.meshes||[])for(const p of m.primitives||[])if(![undefined,4].includes(p.mode))throw Error('Only triangle mesh primitives are supported. Convert lines or points to meshes.');
  for(const item of [...(json.buffers||[]),...(json.images||[])])if(item.uri!==undefined){if(typeof item.uri!=='string')throw Error('Invalid resource URI.');safeAsset(item.uri);}
  let bytes=0;for(const b of json.buffers||[]){if(!Number.isSafeInteger(b.byteLength)||b.byteLength<1||b.byteLength>MAX_BYTES)throw Error('Invalid glTF buffer length.');bytes+=b.byteLength;if(!b.uri&&(!bin||bin.length<b.byteLength))throw Error('Missing or truncated binary buffer.');}if(bytes>MAX_BYTES)throw Error('Decoded buffers exceed 50 MiB.');
  let decodedViews=0;for(const bv of json.bufferViews||[]){const b=json.buffers?.[bv.buffer];if(!b||!Number.isSafeInteger(bv.byteLength)||bv.byteLength<0||!Number.isSafeInteger(bv.byteOffset??0)||(bv.byteOffset??0)<0||(bv.byteOffset??0)+bv.byteLength>b.byteLength)throw Error('Invalid glTF buffer view.');const ext=bv.extensions?.EXT_meshopt_compression;if(ext){const source=json.buffers?.[ext.buffer];if(!source||!Number.isSafeInteger(ext.count)||ext.count<0||ext.count>3000000||!Number.isSafeInteger(ext.byteStride)||ext.byteStride<1||ext.byteStride>256||!Number.isSafeInteger(ext.byteLength)||ext.byteLength<1||!Number.isSafeInteger(ext.byteOffset??0)||(ext.byteOffset??0)<0||(ext.byteOffset??0)+ext.byteLength>source.byteLength)throw Error('Invalid Meshopt buffer bounds.');decodedViews+=ext.count*ext.byteStride;if(decodedViews>128*1024*1024)throw Error('Decoded Meshopt data exceeds the memory budget.');}}
  // Reject cycles before a loader can recursively allocate nodes.
  const visiting=new Set<number>(),done=new Set<number>();const walk=(i:number,depth=0)=>{if(depth>128||visiting.has(i)||!json.nodes?.[i])throw Error('Invalid or cyclic scene hierarchy.');if(done.has(i))return;visiting.add(i);for(const child of json.nodes[i].children||[]){if(!Number.isInteger(child))throw Error('Invalid child index.');walk(child,depth+1);}visiting.delete(i);done.add(i);};(json.nodes||[]).forEach((_:unknown,i:number)=>walk(i));
  return {json,bin};
}
export function validateOBJIndices(text:string){
  let vertices=0,triangles=0;const faces:number[][]=[];
  for(const raw of text.split(/\r?\n/)){const line=raw.trim().split('#')[0].trim();if(/^v\s/.test(line)){const values=line.split(/\s+/).slice(1,4).map(Number);if(values.length!==3||values.some(n=>!Number.isFinite(n)||Math.abs(n)>1e9))throw Error('Invalid OBJ vertex.');vertices++;if(vertices>3000000)throw Error('OBJ exceeds 3 million stored vertices.');}
    if(/^f\s/.test(line)){const refs=line.split(/\s+/).slice(1).map(token=>Number(token.split('/')[0]));if(refs.length<3||refs.length>10000||refs.some(i=>!Number.isInteger(i)||!i||i< -vertices))throw Error('Invalid OBJ face indices.');triangles+=refs.length-2;if(triangles>MAX_TRIANGLES)throw Error('Maximum one million triangles.');faces.push(refs);}}
  if(!vertices||!triangles||faces.some(f=>f.some(i=>i>vertices)))throw Error('OBJ has missing geometry or out-of-range face indices.');
  return {vertices,triangles};
}
export function validateFBX(buffer:ArrayBuffer,onImage?:(bytes:Uint8Array)=>void,onArray?:(bytes:Uint8Array,expected:number)=>void){
  if(buffer.byteLength<30)throw Error('Empty or truncated FBX.');const prefix=new TextDecoder().decode(buffer.slice(0,27));
  if(prefix.startsWith('Kaydara FBX Binary')){
    const v=new DataView(buffer),version=v.getUint32(23,true);if(version<7100)throw Error('Export FBX version 7.1 or later.');const wide=version>=7500;let nodes=0,decoded=0;
    const int=(at:number)=>{if(at+(wide?8:4)>buffer.byteLength)throw Error('Truncated FBX node.');const n=wide?Number(v.getBigUint64(at,true)):v.getUint32(at,true);if(!Number.isSafeInteger(n))throw Error('Invalid FBX offset.');return n;};
    const scan=(start:number,end:number,depth:number)=>{if(depth>128)throw Error('FBX hierarchy is too deep.');let at=start;const header=wide?25:13;
      while(at+header<=end){const stop=int(at);if(stop===0)return;if(stop<=at||stop>end||++nodes>100000)throw Error('Invalid or excessive FBX nodes.');const count=int(at+(wide?8:4)),length=int(at+(wide?16:8)),name=v.getUint8(at+header-1);const nodeName=new TextDecoder().decode(new Uint8Array(buffer,at+header,name));let p=at+header+name,propertyEnd=p+length;if(propertyEnd>stop||count>1000000)throw Error('Invalid FBX properties.');
        for(let i=0;i<count;i++){if(p>=propertyEnd)throw Error('Truncated FBX property.');const type=String.fromCharCode(v.getUint8(p++));const fixed:Record<string,number>={Y:2,C:1,I:4,F:4,D:8,L:8};if(fixed[type])p+=fixed[type];else if('fdlibc'.includes(type)){if(p+12>propertyEnd)throw Error('Truncated FBX array.');const size=v.getUint32(p,true),encoding=v.getUint32(p+4,true),compressed=v.getUint32(p+8,true),stride={f:4,d:8,l:8,i:4,b:1,c:1}[type as 'f'];decoded+=size*stride;if(size>12000000||decoded>128*1024*1024||encoding>1)throw Error('Decoded FBX arrays exceed the memory budget.');if(encoding&&onArray){if(p+12+compressed>propertyEnd)throw Error('Truncated compressed FBX array.');onArray(new Uint8Array(buffer,p+12,compressed),size*stride);}p+=12+(encoding?compressed:size*stride);}else if(type==='S'||type==='R'){if(p+4>propertyEnd)throw Error('Truncated FBX string.');const bytes=v.getUint32(p,true);if(p+4+bytes>propertyEnd)throw Error('Truncated FBX string data.');if(nodeName==='Content'&&bytes&&onImage){const content=new Uint8Array(buffer,p+4,bytes);if(type==='R')onImage(content);else onImage(Uint8Array.from(atob(new TextDecoder().decode(content)),c=>c.charCodeAt(0)));}p+=4+bytes;}else throw Error('Unsupported FBX property.');if(p>propertyEnd)throw Error('Truncated FBX property data.');}
        if(p!==propertyEnd)throw Error('Invalid FBX property length.');if(propertyEnd<stop)scan(propertyEnd,stop,depth+1);at=stop;
      }
    };scan(27,buffer.byteLength,0);return;
  }
  const text=new TextDecoder().decode(buffer);if(!/FBXHeaderExtension\s*:/.test(text)||!/(?:FBXVersion|Version):\s*7\d{3}/.test(text))throw Error('Invalid FBX header. Export modern ASCII or binary FBX.');
  if(onImage)for(const match of text.matchAll(/Content:\s*,?\s*"([A-Za-z0-9+/=\r\n]+)"/g))onImage(Uint8Array.from(atob(match[1]),c=>c.charCodeAt(0)));
  let count=0;for(const m of text.matchAll(/(?:Vertices|PolygonVertexIndex|Normals|UV|Indexes|KeyTime|KeyValueFloat):\s*\*(\d+)/g)){count+=Number(m[1]);if(count>16000000)throw Error('FBX arrays exceed the safe budget.');}
}
