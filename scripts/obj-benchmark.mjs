import fs from 'node:fs';
import {performance} from 'node:perf_hooks';
import {parseOBJ,prepareOBJ,writeSTL} from '../lib/obj/geometry.ts';
const results=[];
for(const count of [12,12000,250000,1000000]){
 const input='v 0 0 0\nv 1 0 0\nv 0 1 0\n'+'f 1 2 3\n'.repeat(count);
 const rssBefore=process.memoryUsage().rss,start=performance.now();
 const parsed=parseOBJ(input),parseMs=performance.now()-start;
 const p=performance.now(),prepared=prepareOBJ(parsed),prepareMs=performance.now()-p;
 const w=performance.now(),data=writeSTL(prepared.positions),writeMs=performance.now()-w;
 results.push({triangles:count,inputBytes:Buffer.byteLength(input),outputBytes:data.byteLength,parseMs,prepareMs,writeMs,extendedDiagnostics:prepared.health!==null,previewEligible:prepared.normals!==null,rssBefore,rssAfter:process.memoryUsage().rss});
 console.log(JSON.stringify(results.at(-1)));
}
fs.mkdirSync('.audit/obj',{recursive:true});fs.writeFileSync('.audit/obj/benchmark.json',JSON.stringify({environment:`Node ${process.version} on ${process.platform}/${process.arch}`,method:'Synthetic repeated triangles, not a representative collection of production models. RSS samples are process-wide, not peak memory. Browser responsiveness measured separately.',results},null,2));
