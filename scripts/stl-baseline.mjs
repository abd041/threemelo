import {chromium} from '@playwright/test';
import fs from 'node:fs';
import {sampleSTL} from '../lib/stl-volume.mjs';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {STLExporter} from 'three/addons/exporters/STLExporter.js';
import {Mesh} from 'three';
const dir='.audit/stl';fs.mkdirSync(dir,{recursive:true});
const binary=sampleSTL();fs.writeFileSync(dir+'/cube.stl',Buffer.from(binary));
fs.writeFileSync(dir+'/cube-ascii.stl',new STLExporter().parse(new Mesh(new STLLoader().parse(binary))));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe'});
const page=await browser.newPage();const report={widths:[],files:[],errors:[]};page.on('pageerror',e=>report.errors.push(e.message));
try{await page.goto('http://127.0.0.1:3010/stl-viewer/');await page.getByRole('button',{name:'Sample cube',exact:true}).waitFor();await page.waitForFunction(()=>!document.querySelector('.stl-studio button').disabled);
for(const [width,height] of [[1920,1080],[1440,900],[1024,768],[768,1024],[430,932],[390,844],[360,800]]){await page.setViewportSize({width,height});await page.screenshot({path:`${dir}/before-${width}.png`,fullPage:true});report.widths.push({width,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)});}
for(const file of ['cube.stl','cube-ascii.stl']){await page.locator('input[type=file]').setInputFiles(dir+'/'+file);await page.waitForTimeout(400);report.files.push({file,stats:await page.locator('.mesh-info').innerText(),status:await page.locator('.status').innerText()});}
}finally{await browser.close();fs.writeFileSync(dir+'/baseline.json',JSON.stringify(report,null,2));}console.log(JSON.stringify(report));
