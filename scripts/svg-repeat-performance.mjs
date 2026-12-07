import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const dir='.audit/svg';
const preserve=run=>{for(const file of ['performance','lighthouse-mobile','lighthouse-desktop'])fs.copyFileSync(`${dir}/after-${file}.json`,`${dir}/after-${file}-${run}.json`);};
preserve(1);
for(let run=2;run<=3;run++){
  const child=spawnSync(process.execPath,['scripts/svg-performance.mjs'],{env:{...process.env,SVG_PHASE:'after'},stdio:'inherit'});
  if(child.status!==0)process.exit(child.status||1);preserve(run);
}
const runs=[1,2,3].map(n=>JSON.parse(fs.readFileSync(`${dir}/after-performance-${n}.json`,'utf8'))),median=values=>[...values].sort((a,b)=>a-b)[1];
const summary={...runs[2],results:['mobile','desktop'].map(mode=>{const values=runs.map(r=>r.results.find(v=>v.mode===mode));return {mode,measurement:'Median of three local Lighthouse lab runs, initial navigation; not field data',scores:Object.fromEntries(Object.keys(values[0].scores).map(k=>[k,median(values.map(v=>v.scores[k]))])),range:[Math.min(...values.map(v=>v.scores.performance)),Math.max(...values.map(v=>v.scores.performance))],lcpMs:median(values.map(v=>v.lcpMs)),cls:median(values.map(v=>v.cls)),tbtMs:median(values.map(v=>v.tbtMs))};})};
fs.writeFileSync(`${dir}/after-performance.json`,JSON.stringify(summary,null,2));
console.log(JSON.stringify(summary.results,null,2));
