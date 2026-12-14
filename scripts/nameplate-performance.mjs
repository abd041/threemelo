import lighthouse from 'lighthouse';
import {launch} from 'chrome-launcher';
import fs from 'node:fs';
const phase=process.argv[2]||'final',dir=`.audit/nameplate/${phase}`,runs=[];
fs.mkdirSync(dir,{recursive:true});
for(const mode of ['mobile','desktop'])for(let run=1;run<=3;run++){
 const chrome=await launch({chromePath:'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe',chromeFlags:['--headless','--no-sandbox']});
 try{const r=(await lighthouse('http://127.0.0.1:4211/3d-nameplate-generator/',{port:chrome.port,output:'json',logLevel:'error',onlyCategories:['performance','accessibility','best-practices','seo'],...(mode==='desktop'?{formFactor:'desktop',screenEmulation:{mobile:false,width:1440,height:900,deviceScaleFactor:1,disabled:false},throttlingMethod:'provided'}:{})})).lhr;
 fs.writeFileSync(`${dir}/${mode}-${run}.json`,JSON.stringify(r));runs.push({mode,run,scores:Object.fromEntries(Object.entries(r.categories).map(([k,v])=>[k,v.score*100])),lcp:r.audits['largest-contentful-paint'].numericValue,cls:r.audits['cumulative-layout-shift'].numericValue,tbt:r.audits['total-blocking-time'].numericValue});fs.writeFileSync(dir+'/runs.json',JSON.stringify(runs,null,2));console.log(runs.at(-1));}finally{await chrome.kill();}
}
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
fs.writeFileSync(dir+'/medians.json',JSON.stringify(['mobile','desktop'].map(mode=>{const r=runs.filter(x=>x.mode===mode);return {mode,scores:Object.fromEntries(Object.keys(r[0].scores).map(k=>[k,median(r.map(v=>v.scores[k]))])),lcp:median(r.map(v=>v.lcp)),cls:median(r.map(v=>v.cls)),tbt:median(r.map(v=>v.tbt))};}),null,2));
process.exit(0);
