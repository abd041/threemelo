import {chromium,webkit,expect} from '@playwright/test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {sampleOBJ} from '../lib/obj/settings.ts';
const base=process.env.OBJ_URL||'http://127.0.0.1:4211',dir='.audit/obj',report={browsers:[],checks:[],large:null};
const candidates=[
 ['Chrome',chromium,{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}],
 ['Edge',chromium,{executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'}],
 ['WebKit',webkit,{executablePath:'C:/Users/HP/AppData/Local/ms-playwright/webkit-2287/Playwright.exe'}],
];
for(const [name,type,options] of candidates){
 if(name==='WebKit'&&process.env.OBJ_WEBKIT!=='1'){report.browsers.push({name,status:'NOT TESTED',reason:'Two attempts (native WebGL and disabled WebGL) stalled in this Windows WebKit harness. Set OBJ_WEBKIT=1 to retry; no Safari compatibility claim.'});continue;}
 if(!fs.existsSync(options.executablePath)){report.browsers.push({name,status:'NOT TESTED',reason:'Executable unavailable'});continue;}
 let browser;
 try{
  console.log(`Testing ${name}`);
  browser=await type.launch({headless:true,timeout:15000,...options});const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});context.setDefaultTimeout(15000);await context.addInitScript(()=>localStorage.setItem('threemelo-consent','{"analytics":false}'));
  if(name==='WebKit')await context.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/i.test(type)?null:original.call(this,type,...args);};});
  const page=await context.newPage();await page.goto(base+'/obj-to-stl/');await page.getByRole('button',{name:'Try Sample OBJ',exact:true}).click();await expect(page.getByRole('button',{name:'Convert OBJ to STL',exact:true})).toBeEnabled({timeout:30000});await page.getByRole('button',{name:'Convert OBJ to STL',exact:true}).click();await expect(page.getByRole('button',{name:'Download STL',exact:true})).toBeVisible({timeout:30000});
  const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download STL',exact:true}).click();const download=await pending;await download.saveAs(`${dir}/${name.toLowerCase()}-sample.stl`);assert.equal(fs.statSync(`${dir}/${name.toLowerCase()}-sample.stl`).size,684);if(name!=='WebKit')await page.screenshot({path:`${dir}/${name.toLowerCase()}-mobile.png`,timeout:10000});report.browsers.push({name,status:name==='WebKit'?'PARTIAL':'PASS',version:browser.version(),scope:name==='WebKit'?'Worker and export tested with WebGL disabled. Native WebGL run stalled in this Windows harness; rendering not verified.':'Narrow viewport, sample worker, binary export and download. Emulation, not a physical device.'});
 }catch(e){report.browsers.push({name,status:'FAIL',error:e.message});}finally{await browser?.close();fs.writeFileSync(dir+'/edge-browser.json',JSON.stringify(report,null,2));}
}
report.browsers.push({name:'Firefox',status:'NOT TESTED',reason:'No Firefox executable installed in the available Playwright browser directory.'});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe'});
try{
 const context=await browser.newContext();await context.addInitScript(()=>localStorage.setItem('threemelo-consent','{"analytics":false}'));const page=await context.newPage();await page.goto(base+'/obj-to-stl/');const input=page.locator('.oc input[type=file]'),button=name=>page.getByRole('button',{name,exact:true});
 const big='v 0 0 0\nv 1 0 0\nv 0 1 0\n'+'f 1 2 3\n'.repeat(250000);
 await page.evaluate(()=>{window.objTicks=0;window.objTicker=setInterval(()=>window.objTicks++,50);});
 const start=performance.now();await input.setInputFiles({name:'large-private.obj',mimeType:'text/plain',buffer:Buffer.from(big)});await expect(button('Convert OBJ to STL')).toBeEnabled({timeout:60000});const inspectMs=performance.now()-start;await expect(page.locator('.oc-empty')).toContainText('All 250,000 triangles remain available');await expect(page.locator('.oc-diagnostics')).toContainText('skipped due to size');const ticks=await page.evaluate(()=>window.objTicks);assert.ok(ticks>5);
 await button('Convert OBJ to STL').click();await expect(button('Download STL')).toBeVisible({timeout:60000});const pending=page.waitForEvent('download');await button('Download STL').click();const download=await pending;await download.saveAs(dir+'/large.stl');const size=fs.statSync(dir+'/large.stl').size;assert.equal(size,12500084);report.large={triangles:250000,inspectMs,totalMs:performance.now()-start,heartbeatTicksDuringInspect:ticks,outputBytes:size};
 await button('Convert OBJ to STL').click();await button('Reset workspace').click();await page.waitForTimeout(500);await expect(button('Download STL')).toHaveCount(0);await expect(page.locator('.oc-summary')).not.toContainText('250,000');
 await input.setInputFiles({name:'old.obj',mimeType:'text/plain',buffer:Buffer.from(big)});await input.setInputFiles({name:'replacement.obj',mimeType:'text/plain',buffer:Buffer.from(sampleOBJ)});await expect(button('Convert OBJ to STL')).toBeEnabled({timeout:30000});await expect(page.locator('.oc-selected')).toContainText('replacement.obj');await expect(page.locator('.oc-summary')).toContainText('684 bytes');await page.waitForTimeout(500);await expect(page.locator('.oc-summary')).not.toContainText('250,000');
 report.checks.push('250,000-triangle worker import/export with UI heartbeat; explicit preview/diagnostics cutoffs; reset during export and file replacement ignore stale jobs');
 // Record the integration's actual consent-gated payloads without contacting analytics.
 await page.route('https://www.googletagmanager.com/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:''}));
 await page.evaluate(()=>{window.dataLayer=[];window.__threemeloAnalyticsAllowed=true;});await button('Try Sample OBJ').click();await expect(button('Convert OBJ to STL')).toBeEnabled();await button('Convert OBJ to STL').click();await expect(button('Download STL')).toBeVisible();await button('Download STL').click();
 const payloads=await page.evaluate(()=>window.dataLayer.filter(e=>e.event?.startsWith('obj_to_stl_')));assert.equal(payloads.filter(e=>e.event==='obj_to_stl_conversion_completed').length,1);assert.equal(payloads.filter(e=>e.event==='obj_to_stl_download').length,1);assert.ok(!JSON.stringify(payloads).includes('.obj'));assert.ok(payloads.every(e=>Object.keys(e).every(k=>['event','tool','detail','page_path','page_location','page_referrer'].includes(k))));report.analytics=payloads;report.checks.push('Consented analytics emit one completion/download custom event with allowlisted metadata, no filename');
 // Preserve related workflows; these use their existing independent engines.
 await page.goto(base+'/stl-to-obj/');await page.locator('input[type=file]').setInputFiles({name:'cube.stl',mimeType:'application/octet-stream',buffer:fs.readFileSync(dir+'/sample.stl')});await page.getByRole('button',{name:'Convert STL to OBJ',exact:true}).click();await expect(page.getByRole('button',{name:'Download OBJ',exact:true})).toBeVisible();report.checks.push('Existing STL to OBJ converter still imports and converts the exported cube');
}catch(e){report.failure=e.stack;throw e;}finally{await browser.close();fs.writeFileSync(dir+'/edge-browser.json',JSON.stringify(report,null,2));}
console.log(JSON.stringify(report,null,2));
