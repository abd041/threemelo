import {chromium, firefox, webkit, expect} from '@playwright/test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {blankProject, templateProject, validateProject, addFurniture, metrics, placementIssues} from '../lib/room-planner.mjs';
const dir='.audit/room';fs.mkdirSync(dir,{recursive:true});
const base=process.env.ROOM_URL||'http://127.0.0.1:4210';
const executablePath=process.env.CHROME_PATH||'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe';
const report={checks:[],errors:[],exports:[],screens:[],widths:[],browsers:[],stress:[]};
const browser=await chromium.launch({headless:true,executablePath});
const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
await context.addInitScript(()=>{
  localStorage.setItem('threemelo-consent','{"analytics":false}');
  if(!localStorage.getItem('threemelo-room-prefs'))localStorage.setItem('threemelo-room-prefs','{"helpSeen":true}');
  window.__draws=0;
  for(const name of ['drawArrays','drawElements']) {const old=WebGL2RenderingContext.prototype[name];WebGL2RenderingContext.prototype[name]=function(...args){window.__draws++;return old.apply(this,args);};}
});
const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));
const button=name=>page.getByRole('button',{name,exact:true});
const field=name=>['Units','View','Walls','Quality','Shape'].includes(name)?page.getByRole('combobox',{name,exact:true}):page.getByLabel(name,{exact:true});
const change=async(name,value)=>{await field(name).fill(String(value));await field(name).press('Enter');};
async function screenshot(name){await page.locator('.rp-studio').screenshot({path:`${dir}/${name}.png`});report.screens.push(name);}
async function download(name,file){const pending=page.waitForEvent('download');await button(name).click();const d=await pending;await d.saveAs(`${dir}/${file}`);report.exports.push({file,bytes:fs.statSync(`${dir}/${file}`).size});return fs.readFileSync(`${dir}/${file}`);}
async function importProject(project){await button('Export').click();await page.locator('input[type=file]').setInputFiles({name:'room.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});await expect(page.locator('.rp-dialog')).toHaveCount(0);}
async function exportProject(file='current.json'){await button('Export').click();const raw=await download('Download JSON',file);await button('Close').click();return JSON.parse(raw);}
try {
  await page.goto(base+'/3d-room-planner/');await expect(page.locator('.rp-viewport canvas')).toBeVisible({timeout:30000});
  report.version=browser.version();
  report.resources=await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('.js')).map(r=>({name:new URL(r.name).pathname,bytes:r.encodedBodySize})));
  await screenshot('empty');
  await field('Units').selectOption('m');await change('Width',5);await change('Length',4);await change('Wall height',2.8);await change('Project name','Verified living room');
  for(const [name,z] of [['Three-seat sofa',-1.3],['Coffee table',0],['TV stand',1.5]]) {await page.locator('.rp-library li button').filter({has:page.getByText(name,{exact:true})}).click();await change('Z position',z);}
  await button('Deselect').click();await field('Search furniture').fill('rug');await page.locator('.rp-library li button').filter({has:page.getByText('Rectangular rug',{exact:true})}).click();
  await change('X position',0.4);await change('Rotation (degrees)',45);await field('Color').fill('#9f7f62');await button('Save').click();await expect(page.locator('.rp-status')).toContainText('Saved in this browser');
  await field('View').selectOption('top');await expect(page.locator('.rp-plan svg')).toBeVisible();await screenshot('floor-plan');
  const plan=page.locator('.rp-plan svg');const box=await plan.boundingBox();await button('Measure').click();await plan.click({position:{x:box.width*0.3,y:box.height*0.4}});await plan.click({position:{x:box.width*0.6,y:box.height*0.4}});await expect(page.locator('.rp-compass')).toContainText('measured');await button('Measure').click();
  await button('Export').click();const png=await download('1280 × 720','plan.png');assert.equal(png.readUInt32BE(16),1280);assert.equal(png.readUInt32BE(20),720);await download('Download PDF','plan.pdf');const json=JSON.parse(await download('Download JSON','living.json'));assert.equal(json.items.length,4);assert.equal(json.width,5);assert.equal(json.height,2.8);await button('Close').click();
  await field('View').selectOption('perspective');await button('Fit').click();await screenshot('living-perspective');
  for(const view of ['isometric','front','back','left','right','perspective']){await field('View').selectOption(view);await screenshot(view);}
  for(const wall of ['all','half','hidden','auto']){await field('Walls').selectOption(wall);await screenshot(`walls-${wall}`);}
  await button('Export').click();const image=await download('1280 × 720','perspective.png');assert.equal(image.readUInt32BE(16),1280);assert.equal(image.readUInt32BE(20),720);await button('Close').click();
  await page.reload();await expect(page.locator('.rp-status')).toContainText('4 objects');await expect(field('Project name')).toHaveValue('Verified living room');
  const restored=await exportProject('restored.json');assert.deepEqual(restored.items,json.items);
  await importProject(json);const round=await exportProject('roundtrip.json');assert.deepEqual(round.items,json.items);assert.equal(round.width,json.width);
  await button('Export').click();await page.locator('input[type=file]').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"version":99}')});await expect(page.locator('.rp-status')).toContainText('Unsupported project version');await button('Close').click();await expect(page.locator('.rp-status')).toContainText('4 objects');
  report.checks.push('Create 5x4x2.8 room, add four items, numeric position/rotation/color, save/refresh, JSON roundtrip, invalid import preservation, seven views, four wall modes, exact PNG dimensions, PDF and measurement');
  // A single isolated object makes pointer offsets and history observable.
  const dragRoom=validateProject(addFurniture({...blankProject(),units:'m',width:5,depth:4,snap:false,wallSnap:false},'sofa-2'));
  await importProject(dragRoom);await field('View').selectOption('top');
  const sofa=page.locator('.rp-plan g').filter({has:page.locator('title',{hasText:'Two-seat sofa'})}).first();
  let bounds=await sofa.boundingBox();await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);await page.mouse.down();await page.mouse.move(bounds.x+bounds.width/2+70,bounds.y+bounds.height/2+25,{steps:10});await page.mouse.up();
  const moved=await exportProject('dragged.json');assert.ok(moved.items[0].x>0.2);await button('Undo').click();let undo=await exportProject('undo.json');assert.equal(undo.items[0].x,0);await button('Redo').click();
  await button('New').click();await button('Replace').click();await expect(page.locator('.rp-status')).toContainText('0 objects');await button('Undo').click();await expect(page.locator('.rp-status')).toContainText('1 object');
  report.checks.push('Real 2D pointer drag, single undo/redo step, new-room save and undo restoration');
  await importProject(templateProject('modern-living'));await field('View').selectOption('perspective');await screenshot('template-living');
  await page.waitForTimeout(1600);const draws=await page.evaluate(()=>window.__draws);await page.waitForTimeout(500);assert.equal(await page.evaluate(()=>window.__draws),draws);
  await button('Zoom in').click();await page.waitForTimeout(200);assert.ok(await page.evaluate(()=>window.__draws)>draws);report.checks.push('Idle drawing stops and camera controls wake rendering');
  for(const name of ['master-bedroom','home-office','compact-kitchen']){await importProject(templateProject(name));await screenshot(name);}
  for(const width of [360,390,430,768,1024,1440,1920]){await page.setViewportSize({width,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);report.widths.push(width);await screenshot(`width-${width}`);}
  await page.setViewportSize({width:1440,height:1000});
  for(const count of [0,10,25,50,100,200]) {
    let p={...blankProject(),width:20,depth:20,units:'m'};
    for(let i=0;i<count;i++)p=addFurniture(p,'side-table',{x:-9+(i%14)*1.3,z:-9+Math.floor(i/14)*1.3});
    p=validateProject(p);const start=performance.now();metrics(p);for(const item of p.items)placementIssues(p,item);const analysisMs=performance.now()-start;
    const openStart=performance.now();await importProject(p);await page.waitForTimeout(100);report.stress.push({count,analysisMs,importAndRenderMs:performance.now()-openStart});
  }
  const fallback=await context.newPage();await fallback.addInitScript(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return String(type).includes('webgl')?null:old.call(this,type,...args);};});
  await fallback.goto(base+'/3d-room-planner/');await expect(fallback.locator('.rp-plan svg')).toBeVisible({timeout:30000});await fallback.getByRole('button',{name:'Export',exact:true}).click();const pending=fallback.waitForEvent('download');await fallback.getByRole('button',{name:'1280 × 720',exact:true}).click();await(await pending).saveAs(`${dir}/fallback.png`);await fallback.close();report.checks.push('WebGL unavailable: independent 2D editing view and PNG export');
  assert.deepEqual(report.errors,[]);
} catch(error) {report.failure=error.stack;await page.screenshot({path:`${dir}/failure.png`,fullPage:true});throw error;}
finally {fs.writeFileSync(`${dir}/browser.json`,JSON.stringify(report,null,2));await browser.close();}
for(const [name,type,options] of [['Edge',chromium,{channel:'msedge'}],['Firefox',firefox,{}],['WebKit',webkit,{}]]){
  let b;try{b=await type.launch({headless:true,...options});const p=await b.newPage();await p.addInitScript(()=>{localStorage.setItem('threemelo-room-prefs','{"helpSeen":true}');localStorage.setItem('threemelo-consent','{"analytics":false}');});await p.goto(base+'/3d-room-planner/');await expect(p.locator('.rp-viewport canvas')).toBeVisible({timeout:30000});await p.getByRole('combobox',{name:'View',exact:true}).selectOption('top');await expect(p.locator('.rp-plan svg')).toBeVisible();report.browsers.push({name,version:b.version(),result:'PASS 2D smoke'});}catch(error){report.browsers.push({name,result:b?'FAIL 2D smoke':'NOT TESTED',reason:error.message});}finally{await b?.close();}
}
fs.writeFileSync(`${dir}/browser.json`,JSON.stringify(report,null,2));console.log(JSON.stringify({checks:report.checks,browsers:report.browsers,stress:report.stress},null,2));
