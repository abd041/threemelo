import lighthouse from 'lighthouse';
import {launch} from 'chrome-launcher';
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
const phase=process.env.SVG_PHASE==='before'?'before':'after',dir='.audit/svg',base=process.env.SVG_URL||'http://127.0.0.1:4208';
fs.mkdirSync(dir,{recursive:true});
const results=[];
for(const mode of ['mobile','desktop']) {
  const chrome=await launch({chromePath:process.env.CHROME_PATH||'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe',chromeFlags:['--headless','--no-sandbox']});
  try {
    const result=await lighthouse(base+'/svg-to-stl/',{port:chrome.port,output:'json',logLevel:'error',onlyCategories:['performance','accessibility','best-practices','seo'],...(mode==='desktop'?{formFactor:'desktop',screenEmulation:{mobile:false,width:1440,height:900,deviceScaleFactor:1,disabled:false},throttlingMethod:'provided'}:{})});
    fs.writeFileSync(`${dir}/${phase}-lighthouse-${mode}.json`,result.report);
    const r=result.lhr;
    results.push({mode,measurement:'Local production export, initial navigation; Lighthouse lab data, not field INP',scores:Object.fromEntries(Object.entries(r.categories).map(([k,v])=>[k,v.score*100])),lcpMs:r.audits['largest-contentful-paint'].numericValue,cls:r.audits['cumulative-layout-shift'].numericValue,tbtMs:r.audits['total-blocking-time'].numericValue});
    console.log(JSON.stringify(results.at(-1)));
  } finally { await chrome.kill(); }
}
const html=fs.readFileSync('out/svg-to-stl/index.html','utf8'),scripts=[...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m=>m[1]);
fs.writeFileSync(`${dir}/${phase}-performance.json`,JSON.stringify({results,htmlBytes:Buffer.byteLength(html),scripts:scripts.map(src=>({src,gzip:gzipSync(fs.readFileSync('out'+src)).length}))},null,2));
process.exit(0);
