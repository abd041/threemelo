import {chromium} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
const dir='.audit/box/baseline';fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe'});
const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),report={errors:[],widths:[]};
await page.addInitScript(()=>localStorage.setItem('threemelo-consent','{"analytics":false}'));
page.on('pageerror',e=>report.errors.push(e.message));
await page.goto('http://127.0.0.1:4210/box-mockup-generator/');await page.getByRole('button',{name:'Download PNG',exact:true}).waitFor();await page.waitForTimeout(2000);
report.scripts=await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.js')).map(r=>({url:new URL(r.name).pathname,bytes:r.encodedBodySize})));
for(const width of [320,375,390,414,768,1024,1440,1920]){await page.setViewportSize({width,height:1000});await page.screenshot({path:`${dir}/${width}.png`,fullPage:true});report.widths.push({width,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)});}
report.axe=(await new AxeBuilder({page}).analyze()).violations.map(v=>({id:v.id,impact:v.impact,count:v.nodes.length}));
fs.writeFileSync(dir+'/browser.json',JSON.stringify(report,null,2));await browser.close();
