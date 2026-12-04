import * as T from 'three';
import {selectFiles,gltfDocument,safeAsset,validateOBJIndices,validateFBX} from '../../lib/model-viewer/validation';
import {parseSTL} from '../../lib/stl/geometry';
import {disposeTree,inspect} from '../../lib/model-viewer/scene';
import {imageDimensions,validateDimensions} from '../../lib/shirt/image-header';
export type Loaded={root:T.Object3D;clips:T.AnimationClip[];name:string;format:string;bytes:number};
const key=(s:string)=>decodeURIComponent(s).replace(/\\/g,'/').split('/').at(-1)!.toLowerCase();
export async function loadFiles(files:File[],renderer:T.WebGLRenderer,signal:AbortSignal):Promise<Loaded>{
  const {root:file,format}=selectFiles(files),urls=new Set<string>(),byName=new Map(files.map(f=>[key(f.name),f])),manager=new T.LoadingManager();let result:T.Object3D|undefined;const cleaners:(()=>void)[]=[];
  const check=()=>{if(signal.aborted)throw new DOMException('Loading cancelled.','AbortError');};
  const url=(blob:Blob)=>{const u=URL.createObjectURL(blob);urls.add(u);return u;};
  const resolve=(uri:string)=>{safeAsset(uri);if(uri.startsWith('data:'))return uri;const f=byName.get(key(uri));if(!f)throw Error('Missing local asset: '+key(uri)+'. Select it together with the model.');return url(f);};
  manager.setURLModifier(uri=>{if(urls.has(uri))return uri;if(uri.startsWith('blob:')){urls.add(uri);return uri;}return resolve(uri);});
  let assetsDone:Promise<void>|null=null;manager.onStart=()=>{if(!assetsDone){assetsDone=new Promise((resolve,reject)=>{manager.onLoad=resolve;manager.onError=()=>reject(Error('Could not decode a local texture or buffer. Check the supporting files.'));});assetsDone.catch(()=>{});}};
  let pixels=0;const checkImage=(bytes:Uint8Array)=>{let dimensions=imageDimensions(bytes);const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);if(bytes.length>=26&&bytes[0]===66&&bytes[1]===77)dimensions=[Math.abs(v.getInt32(18,true)),Math.abs(v.getInt32(22,true))];if(bytes.length>=48&&bytes[0]===171&&bytes[1]===75&&bytes[2]===84&&bytes[5]===50)dimensions=[v.getUint32(20,true),v.getUint32(24,true)];if(!dimensions)throw Error('Unsupported or malformed texture header. Use PNG, JPEG, WebP, BMP or KTX2.');validateDimensions(dimensions);pixels+=dimensions[0]*dimensions[1];if(pixels>64000000)throw Error('Decoded textures exceed the combined 64 megapixel budget.');};
  try{
    check();for(const image of files.filter(f=>/\.(png|jpe?g|webp|bmp|ktx2)$/i.test(f.name))){checkImage(new Uint8Array(await image.arrayBuffer()));check();}const buffer=await file.arrayBuffer();check();let clips:T.AnimationClip[]=[];
    if(format==='stl'){const parsed=parseSTL(buffer);const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(parsed.positions,3));geometry.computeVertexNormals();result=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0xa78bfa,roughness:.55}));}
    else if(format==='obj'){
      const source=new TextDecoder().decode(buffer);validateOBJIndices(source);const {OBJLoader}=await import('three/addons/loaders/OBJLoader.js');const loader=new OBJLoader(manager);const refs=[...source.matchAll(/^\s*mtllib\s+(.+)$/gm)].map(m=>m[1].trim());
      for(const ref of refs){safeAsset(ref);if(!byName.has(key(ref)))throw Error('Missing local MTL: '+ref);}
      const mtl=files.find(f=>/\.mtl$/i.test(f.name));if(mtl){const text=await mtl.text();for(const match of text.matchAll(/^\s*(?:map_\w+|bump|disp|decal|norm)\s+(.+)$/gmi)){const ref=match[1].trim().split(/\s+/).at(-1)!;resolve(ref);}const {MTLLoader}=await import('three/addons/loaders/MTLLoader.js');const materials=new MTLLoader(manager).parse(text,'');materials.preload();loader.setMaterials(materials);}result=loader.parse(source);
    }else if(format==='fbx'){const arrays:{bytes:Uint8Array;expected:number}[]=[];validateFBX(buffer,checkImage,(bytes,expected)=>arrays.push({bytes,expected}));for(const array of arrays){if(typeof DecompressionStream==='undefined')throw Error('This browser cannot validate compressed FBX. Export ASCII FBX or GLB instead.');const reader=new Blob([new Uint8Array(array.bytes)]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();let total=0;try{while(true){check();const chunk=await reader.read();if(chunk.done)break;total+=chunk.value.byteLength;if(total>array.expected)throw Error('Compressed FBX array exceeds its declared size.');}if(total!==array.expected)throw Error('Truncated compressed FBX array.');}finally{await reader.cancel();}}const raw=new TextDecoder().decode(buffer);if(/(?:blob:|data:image\/)/i.test(raw))throw Error('Export embedded URI textures as companion image files.');const {FBXLoader}=await import('three/addons/loaders/FBXLoader.js');result=new FBXLoader(manager).parse(buffer,'');clips=result.animations;}
    else{
      const {json,bin}=gltfDocument(format==='glb'?buffer:new TextDecoder().decode(buffer));
      const buffers:Uint8Array[]=[];for(const b of json.buffers||[]){if(b.uri){const original=b.uri;b.uri=resolve(original);const bytes=original.startsWith('data:')?Uint8Array.from(atob(original.split(',')[1]),c=>c.charCodeAt(0)):new Uint8Array(await byName.get(key(original))!.arrayBuffer());if(bytes.length<b.byteLength)throw Error('Truncated local buffer.');buffers.push(bytes);}else if(bin){buffers.push(bin);b.uri=url(new Blob([new Uint8Array(bin)]));}}
      for(const img of json.images||[]){if(img.uri?.startsWith('data:'))checkImage(Uint8Array.from(atob(img.uri.split(',')[1]),c=>c.charCodeAt(0)));else if(img.bufferView!==undefined){const bv=json.bufferViews?.[img.bufferView],buffer=buffers[bv?.buffer];if(!bv||!buffer)throw Error('Missing texture buffer view.');checkImage(buffer.subarray(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength));}}
      for(const img of json.images||[])if(img.uri)img.uri=resolve(img.uri);
      const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');const loader=new GLTFLoader(manager),extensions=json.extensionsUsed||[];
      if(extensions.includes('KHR_draco_mesh_compression')){const {DRACOLoader}=await import('three/addons/loaders/DRACOLoader.js');const decoder=new DRACOLoader().setDecoderPath('/decoders/draco/').setWorkerLimit(1);loader.setDRACOLoader(decoder);cleaners.push(()=>decoder.dispose());}
      if(extensions.includes('EXT_meshopt_compression')){const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');loader.setMeshoptDecoder(MeshoptDecoder);}
      if(extensions.includes('KHR_texture_basisu')){const {KTX2Loader}=await import('three/addons/loaders/KTX2Loader.js');const decoder=new KTX2Loader().setTranscoderPath('/decoders/basis/').setWorkerLimit(1).detectSupport(renderer);loader.setKTX2Loader(decoder);cleaners.push(()=>decoder.dispose());}
      check();const gltf=await loader.parseAsync(JSON.stringify(json),'');result=gltf.scene;clips=gltf.animations;
    }
    if(assetsDone)await assetsDone;check();if(!result)throw Error('No scene was returned.');result.name=result.name||file.name;inspect(result,clips);return {root:result,clips,name:file.name,format,bytes:files.reduce((n,f)=>n+f.size,0)};
  }catch(error){if(result)disposeTree(result);throw error;}finally{cleaners.forEach(f=>f());urls.forEach(u=>URL.revokeObjectURL(u));}
}
