import fs from 'node:fs';
import {convert} from '../lib/svg/geometry.ts';
import {defaults} from '../lib/svg/config.ts';
import {samples} from '../lib/svg/samples.ts';
const dense='<svg xmlns="http://www.w3.org/2000/svg">'+Array.from({length:100},(_,i)=>`<circle cx="${(i%10)*22}" cy="${Math.floor(i/10)*22}" r="9"/>`).join('')+'</svg>';
const inputs=[samples[0],samples[2],samples[4],samples[5],{name:'100 disconnected curved components',svg:dense}];
const results=[];
for(const source of inputs){const runs=[];let result;for(let i=0;i<3;i++){result=convert(source.svg,{...defaults,detail:24},true);runs.push(result.duration);}results.push({name:source.name,inputBytes:Buffer.byteLength(source.svg),runsMs:runs,medianMs:[...runs].sort((a,b)=>a-b)[1],triangles:result.metrics.triangles,components:result.metrics.diagnostics.components,closed:result.metrics.diagnostics.closed,volume:result.metrics.volume});}
const output={environment:`Node ${process.version}, local CPU, in-process conversion; excludes worker startup and rendering`,results};fs.writeFileSync('.audit/svg/benchmarks.json',JSON.stringify(output,null,2));console.log(JSON.stringify(output,null,2));
