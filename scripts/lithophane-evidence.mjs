import fs from 'node:fs';
import os from 'node:os';
import sharp from 'sharp';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {defaults,shapes} from '../lib/lithophane/config.ts';
import {buildLithophane} from '../lib/lithophane/geometry.ts';
import {validateLithophane} from '../lib/lithophane/validation.ts';
import {validateMesh} from '../lib/vase/validation.ts';
import {exportSTL} from '../lib/lithophane/exports.ts';
const out='.audit/lithophane';fs.mkdirSync(out,{recursive:true});
const {data,info}=await sharp('public/lithophane-samples/portrait.webp').resize({width:600}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
const source={width:info.width,height:info.height,pixels:new Uint8ClampedArray(data)},report={environment:{node:process.version,cpu:os.cpus()[0].model,logicalCPUs:os.cpus().length,memoryGiB:os.totalmem()/1024**3},exports:[],benchmarks:[]};
for(const shape of shapes){const c={...defaults,shape,height:125,quality:'draft',frame:true},start=performance.now(),mesh=buildLithophane(source,c,'export'),metrics=validateLithophane(mesh),buffer=exportSTL(mesh,true,metrics);if(!metrics.valid)throw Error(metrics.errors.join(' '));fs.writeFileSync(`${out}/verified-${shape}.stl`,new Uint8Array(buffer));const parsed=new STLLoader().parse(buffer),positions=parsed.attributes.position.array,independent=validateMesh({positions,indices:Uint32Array.from({length:positions.length/3},(_,i)=>i)});if(!independent.valid)throw Error(shape+': '+independent.errors.join(' '));report.exports.push({shape,settings:c,bytes:buffer.byteLength,milliseconds:performance.now()-start,...metrics,independent:{parser:'Three.js STLLoader',validator:'Existing vase validator (separate implementation)',valid:independent.valid,dimensions:independent.dimensions,volume:independent.volume}});parsed.dispose();}
for(const quality of ['draft','standard','high','ultra']){const start=performance.now(),mesh=buildLithophane(source,{...defaults,height:125,quality},'export'),generated=performance.now(),metrics=validateLithophane(mesh),validated=performance.now(),buffer=exportSTL(mesh,true,metrics),finished=performance.now();report.benchmarks.push({quality,triangles:metrics.triangles,vertices:metrics.vertices,bytes:buffer.byteLength,generationMs:generated-start,validationMs:validated-generated,serializationMs:finished-validated,totalMs:finished-start,valid:metrics.valid,rssMiB:process.memoryUsage().rss/1024**2});}
fs.writeFileSync(out+'/export-evidence.json',JSON.stringify(report,null,2));console.log(JSON.stringify({exports:report.exports.length,benchmarks:report.benchmarks}));
