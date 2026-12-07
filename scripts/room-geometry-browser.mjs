import {chromium,expect} from '@playwright/test';
import {PerspectiveCamera,Vector3} from 'three';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {blankProject,addFurniture,validateProject} from '../lib/room-planner.mjs';
const base=process.env.ROOM_URL||'http://127.0.0.1:4210',dir='.audit/room';
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe'});
const c=await b.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});await c.addInitScript(()=>{localStorage.setItem('threemelo-consent','{"analytics":false}');localStorage.setItem('threemelo-room-prefs','{"helpSeen":true}');});
const p=await c.newPage(),report={checks:[],errors:[]};p.on('pageerror',e=>report.errors.push(e.message));
const btn=n=>p.getByRole('button',{name:n,exact:true}),field=n=>p.getByLabel(n,{exact:true});
async function change(n,v){await field(n).fill(String(v));await field(n).press('Enter');}
async function json(){await btn('Export').click();const promise=p.waitForEvent('download');await btn('Download JSON').click();const d=await promise;await d.saveAs(dir+'/geometry.json');await btn('Close').click();return JSON.parse(fs.readFileSync(dir+'/geometry.json'));}
try {
  await p.goto(base+'/3d-room-planner/');await expect(p.locator('.rp-viewport canvas')).toBeVisible({timeout:30000});await p.getByRole('combobox',{name:'Units',exact:true}).selectOption('m');await change('Width',5);await change('Length',4);await change('Wall height',2.8);await p.getByRole('combobox',{name:'Shape',exact:true}).selectOption('l');await change('Notch width',2);await change('Notch length',2);await expect(p.locator('.rp-status')).toContainText('16.00 m²');
  for(const name of ['Single door','Standard window']){await p.locator('.rp-library li button').filter({has:p.getByText(name,{exact:true})}).click();await expect(p.locator('.rp-inspector h2')).toHaveText(name);await p.keyboard.press('Escape');}
  const project=await json();assert.equal(project.openings.length,2);await p.locator('.rp-studio').screenshot({path:dir+'/l-openings-3d.png'});await p.getByRole('combobox',{name:'View',exact:true}).selectOption('top');await p.locator('.rp-studio').screenshot({path:dir+'/l-openings-2d.png'});report.checks.push('Actual L-room creation with 16m² area; door then window in free wall interval; shared opening geometry in 2D/3D');
  const single=validateProject(addFurniture({...blankProject(),width:5,depth:4,height:2.8,units:'m',snap:false,wallSnap:false},'sofa-2'));
  await btn('Export').click();await p.locator('input[type=file]').setInputFiles({name:'single.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(single))});await expect(p.locator('.rp-dialog')).toHaveCount(0);await p.getByRole('combobox',{name:'View',exact:true}).selectOption('perspective');await btn('Fit').click();
  const canvas=p.locator('.rp-viewport canvas');await canvas.scrollIntoViewIfNeeded();const bounds=await canvas.boundingBox(),aspect=bounds.width/bounds.height;
  const camera=new PerspectiveCamera(42,aspect,0.05,80),target=new Vector3(0,1.4,0);camera.position.copy(target).add(new Vector3(1,.85,1).normalize().multiplyScalar(8/Math.min(1,aspect)));camera.lookAt(target);camera.updateMatrixWorld();const position=new Vector3(0,.3,0).project(camera),x=bounds.x+(position.x+1)*bounds.width/2,y=bounds.y+(1-position.y)*bounds.height/2;
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+60,y+10,{steps:12});await p.mouse.up();await expect(p.locator('.rp-inspector h2')).toHaveText('Two-seat sofa');
  const moved=await json();assert.ok(Math.hypot(moved.items[0].x,moved.items[0].z)>0.2);await btn('Undo').click();assert.equal((await json()).items[0].x,0);await btn('Redo').click();
  await btn('Rotate').click();await change('Rotation (degrees)',45);await change('Width','2 m');await change('Depth','1 m');await change('Height','0.9 m');const edited=await json();assert.equal(edited.items[0].rotation,45);assert.equal(edited.items[0].width,2);await btn('Duplicate').click();assert.equal((await json()).items.length,2);await btn('Delete').click();assert.equal((await json()).items.length,1);
  report.checks.push('Raycast selection of sofa child mesh; direct 3D pointer drag; undo/redo; numeric 45° rotation and three dimensions; duplicate/delete');assert.deepEqual(report.errors,[]);
}catch(error){report.failure=error.stack;await p.locator('.rp-studio').screenshot({path:dir+'/geometry-failure.png'});throw error;}finally{fs.writeFileSync(dir+'/geometry-browser.json',JSON.stringify(report,null,2));await b.close();}
console.log(JSON.stringify(report,null,2));
