import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.ROOM_URL||'http://127.0.0.1:4210',dir='.audit/room';
fs.mkdirSync(dir,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe'});
const report={checks:[],errors:[]};
const setup=async c=>c.addInitScript(()=>{localStorage.setItem('threemelo-consent','{"analytics":false}');localStorage.setItem('threemelo-room-prefs','{"helpSeen":true}');});
const add=async p=>{await expect(p.locator('.rp-viewport canvas')).toBeVisible({timeout:30000});await p.locator('.rp-library li button').filter({has:p.getByText('Two-seat sofa',{exact:true})}).click();};
try {
  const c=await b.newContext({viewport:{width:1440,height:1000}});await setup(c);const p=await c.newPage();p.on('pageerror',e=>report.errors.push(e.message));
  await p.goto(base+'/3d-room-planner/');await expect(p.locator('.rp-viewport canvas')).toBeVisible({timeout:30000});
  await p.evaluate(()=>{const old=IDBObjectStore.prototype.put;window.__restorePut=()=>IDBObjectStore.prototype.put=old;IDBObjectStore.prototype.put=function(...args){const request=old.apply(this,args);request.addEventListener('success',()=>this.transaction.abort());return request;};});
  await add(p);await p.getByRole('button',{name:'Save',exact:true}).click();await expect(p.locator('.rp-status')).toContainText('Saved in this browser');
  const fallback=await p.evaluate(()=>JSON.parse(localStorage.getItem('threemelo-room-projects')));assert.equal(fallback.length,1);assert.equal(fallback[0].items.length,1);
  await p.evaluate(()=>window.__restorePut());await p.reload();await expect(p.locator('.rp-status')).toContainText('1 object');
  report.checks.push('IndexedDB abort after request success triggers localStorage fallback; fallback remains visible when IndexedDB works on reload');
  // Browser shortcuts outside the editor must not delete furniture.
  await p.locator('h1').evaluate(node=>{node.tabIndex=0;node.focus();});await p.keyboard.press('Delete');await expect(p.locator('.rp-status')).toContainText('1 object');
  await p.getByRole('button',{name:'Help',exact:true}).click();await p.getByRole('button',{name:'Close',exact:true}).focus();await p.keyboard.press('Tab');await expect(p.getByRole('button',{name:'Close',exact:true})).toBeFocused();await p.keyboard.press('Escape');await expect(p.locator('.rp-dialog')).toHaveCount(0);
  report.checks.push('Editor shortcuts scoped to focus; Help dialog Tab wraps and Escape closes');
  await expect(p.locator('.rp-viewport canvas')).toBeVisible({timeout:30000});
  const supported=await p.evaluate(()=>{const gl=document.querySelector('.rp-viewport canvas').getContext('webgl2');const ext=gl.getExtension('WEBGL_lose_context');window.__restoreContext=()=>ext.restoreContext();if(ext)ext.loseContext();return !!ext;});
  if(supported){await expect(p.locator('.rp-plan svg')).toBeVisible();await p.waitForTimeout(200);await p.evaluate(()=>window.__restoreContext());await expect(p.locator('.rp-viewport canvas')).toBeVisible({timeout:15000});report.checks.push('Real WebGL context loss activates 2D fallback; restored context returns to 3D');}
  await c.close();
  const denied=await b.newContext({viewport:{width:1440,height:1000}});await setup(denied);await denied.addInitScript(()=>{Object.defineProperty(window,'indexedDB',{value:undefined});const old=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='threemelo-room-projects')throw new DOMException('Quota exceeded','QuotaExceededError');return old.call(this,key,value);};});
  const d=await denied.newPage();d.on('pageerror',e=>report.errors.push(e.message));await d.goto(base+'/3d-room-planner/');await add(d);await expect(d.locator('.rp-status')).toContainText('1 object');await d.getByRole('button',{name:'Save',exact:true}).click();await expect(d.locator('.rp-status')).toContainText('Browser storage refused');await expect(d.locator('.rp-status')).toContainText('1 object');await d.getByRole('button',{name:'New',exact:true}).click();await d.getByRole('button',{name:'Replace',exact:true}).click();await expect(d.locator('.rp-status')).toContainText('1 object');await expect(d.getByRole('dialog')).toBeVisible();report.checks.push('Storage denial reports actionable error and refuses replacement that would lose current work');await denied.close();
  const mobile=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});await setup(mobile);const m=await mobile.newPage();m.on('pageerror',e=>report.errors.push(e.message));await m.goto(base+'/3d-room-planner/');await m.getByRole('button',{name:'Furniture',exact:true}).tap();await m.locator('.rp-library li button').filter({has:m.getByText('Two-seat sofa',{exact:true})}).tap();await m.getByRole('button',{name:'Edit',exact:true}).tap();await m.getByLabel('Width',{exact:true}).fill('2 m');await m.getByLabel('Width',{exact:true}).press('Enter');await m.getByRole('button',{name:'Edit',exact:true}).tap();await m.getByRole('combobox',{name:'View',exact:true}).selectOption('top');
  const sofa=m.locator('.rp-plan g').filter({has:m.locator('title',{hasText:'Two-seat sofa'})}).first();await sofa.scrollIntoViewIfNeeded();const box=await sofa.boundingBox();
  const cdp=await mobile.newCDPSession(m),x=box.x+box.width/2,y=box.y+box.height/2;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+i*5,y:y+i*2}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await m.waitForTimeout(150);
  await m.getByRole('button',{name:'Save',exact:true}).tap();await expect(m.locator('.rp-status')).toContainText(/Saved (in|automatically)/);
  await m.getByRole('button',{name:'Export',exact:true}).first().tap();const pending=m.waitForEvent('download');await m.getByRole('button',{name:'Download JSON',exact:true}).tap();const file=await pending;await file.saveAs(`${dir}/mobile.json`);const project=JSON.parse(fs.readFileSync(`${dir}/mobile.json`));assert.equal(project.items[0].width,2);assert.notEqual(project.items[0].x,0);
  const image=m.waitForEvent('download');await m.getByRole('button',{name:'1280 × 720',exact:true}).tap();await(await image).saveAs(`${dir}/mobile.png`);await m.getByRole('button',{name:'Close',exact:true}).tap();await m.locator('.rp-studio').screenshot({path:`${dir}/mobile-touch.png`});report.checks.push('390px touch emulation: catalog, numeric resize, touch drag, local save and JSON/PNG download');await mobile.close();
  assert.deepEqual(report.errors,[]);
}catch(error){report.failure=error.stack;for(const [i,c] of b.contexts().entries())for(const [j,p] of c.pages().entries())await p.screenshot({path:dir+'/resilience-failure-'+i+'-'+j+'.png',fullPage:true});throw error;}finally{fs.writeFileSync(`${dir}/resilience.json`,JSON.stringify(report,null,2));await b.close();}
console.log(JSON.stringify(report,null,2));
