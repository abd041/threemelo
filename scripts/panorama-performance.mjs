import fs from 'node:fs';
import lighthouse from 'lighthouse';
import {launch} from 'chrome-launcher';
import {throttling, userAgents} from 'lighthouse/core/config/constants.js';
const phase=process.argv[2]||'after', base=process.env.PANORAMA_URL||'http://127.0.0.1:4196';
fs.mkdirSync('.audit/panorama',{recursive:true});
const results=[];
for(const formFactor of ['mobile','desktop']){
  const chrome=await launch({chromePath:process.env.CHROME_PATH||'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe',chromeFlags:['--headless','--disable-dev-shm-usage']});
  try {
    const {lhr}=await lighthouse(base+'/360-image-viewer/',{port:chrome.port,output:'json',logLevel:'error',onlyCategories:['performance','accessibility','best-practices','seo'],formFactor,emulatedUserAgent:userAgents[formFactor],throttling:formFactor==='desktop'?throttling.desktopDense4G:throttling.mobileSlow4G,screenEmulation:formFactor==='desktop'?{mobile:false,width:1440,height:900,deviceScaleFactor:1,disabled:false}:undefined,throttlingMethod:'simulate'});
    fs.writeFileSync(`.audit/panorama/lighthouse-${phase}-${formFactor}.json`,JSON.stringify(lhr,null,2));
    if(lhr.runtimeError)throw Error(`No valid Lighthouse measurement: ${lhr.runtimeError.code}: ${lhr.runtimeError.message}`);
    const result={formFactor,scores:Object.fromEntries(Object.entries(lhr.categories).map(([key,value])=>[key,Math.round(value.score*100)])),metrics:Object.fromEntries(['first-contentful-paint','largest-contentful-paint','total-blocking-time','cumulative-layout-shift','speed-index'].map(key=>[key,lhr.audits[key].numericValue])),failures:Object.values(lhr.audits).filter(a=>a.score!==null&&a.score<1).map(a=>({id:a.id,title:a.title,score:a.score}))};
    results.push(result);console.log(JSON.stringify(result));
  }finally{await chrome.kill();}
}
fs.writeFileSync(`.audit/panorama/performance-${phase}.json`,JSON.stringify(results,null,2));
