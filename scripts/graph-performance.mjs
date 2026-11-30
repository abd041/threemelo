import lighthouse from 'lighthouse';
import {launch} from 'chrome-launcher';
import fs from 'node:fs';
const chrome=await launch({chromePath:'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe',chromeFlags:['--headless','--no-sandbox']});
try{
  const result=await lighthouse(`${process.env.GRAPH_URL||'http://127.0.0.1:4186'}/3d-graphing-calculator/`,{port:chrome.port,output:'json',logLevel:'error',onlyCategories:['performance','accessibility','best-practices','seo']});
  fs.writeFileSync('.audit/graph/lighthouse.json',result.report);const r=result.lhr,scripts=r.audits['network-requests'].details.items.filter(i=>i.resourceType==='Script');
  const summary={mode:'Lighthouse mobile simulated throttling; local production static export; not field data',scores:Object.fromEntries(Object.entries(r.categories).map(([k,v])=>[k,v.score*100])),lcp:r.audits['largest-contentful-paint'].numericValue,cls:r.audits['cumulative-layout-shift'].numericValue,tbt:r.audits['total-blocking-time'].numericValue,scriptResourceBytes:scripts.reduce((n,s)=>n+s.resourceSize,0),scriptTransferBytes:scripts.reduce((n,s)=>n+s.transferSize,0),failures:Object.entries(r.audits).filter(([,a])=>a.score!==null&&a.score<1).map(([id,a])=>({id,score:a.score,value:a.displayValue}))};
  fs.writeFileSync('.audit/graph/performance.json',JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));
}finally{await chrome.kill();}
process.exit(0);
