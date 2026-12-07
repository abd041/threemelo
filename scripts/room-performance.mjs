import {chromium,expect} from '@playwright/test';
import fs from 'node:fs';
import {addFurniture,blankProject,validateProject} from '../lib/room-planner.mjs';
const base=process.env.ROOM_URL||'http://127.0.0.1:4210';
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe'});
const c=await b.newContext({viewport:{width:1440,height:1000}});
await c.addInitScript(()=>{
  localStorage.setItem('threemelo-room-prefs','{"helpSeen":true}');localStorage.setItem('threemelo-consent','{"analytics":false}');
  window.__resources={Buffer:0,Texture:0,Program:0};window.__draws=0;window.__frames=[];
  for(const type of Object.keys(window.__resources))for(const [prefix,sign] of [['create',1],['delete',-1]]) {
    const old=WebGL2RenderingContext.prototype[prefix+type];WebGL2RenderingContext.prototype[prefix+type]=function(...args){const result=old.apply(this,args);if(prefix==='create'?result:args[0])window.__resources[type]+=sign;return result;};
  }
  for(const name of ['drawArrays','drawElements']){const old=WebGL2RenderingContext.prototype[name];WebGL2RenderingContext.prototype[name]=function(...args){window.__draws++;return old.apply(this,args);};}
  const raf=window.requestAnimationFrame;window.requestAnimationFrame=fn=>raf(time=>{const start=performance.now(),before=window.__draws;fn(time);if(window.__draws>before)window.__frames.push(performance.now()-start);});
});
const p=await c.newPage(),result={browser:b.version(),quality:'balanced',samples:[],limitations:'Headless desktop browser. Callback CPU time excludes asynchronous GPU completion. Import time includes Playwright/file validation and a 200ms settling delay. Not physical mobile FPS.'};
const btn=n=>p.getByRole('button',{name:n,exact:true});
try {
  await p.goto(base+'/3d-room-planner/');await expect(p.locator('.rp-viewport canvas')).toBeVisible({timeout:30000});await p.getByRole('combobox',{name:'Quality',exact:true}).selectOption('balanced');
  result.graphics=await p.evaluate(()=>{const gl=document.querySelector('.rp-viewport canvas').getContext('webgl2'),e=gl.getExtension('WEBGL_debug_renderer_info');return {vendor:e?gl.getParameter(e.UNMASKED_VENDOR_WEBGL):null,renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):null,dpr:devicePixelRatio,cores:navigator.hardwareConcurrency};});
  for(const count of [0,10,25,50,100,200]){
    let project={...blankProject(),width:20,depth:20,units:'m'};
    for(let i=0;i<count;i++)project=addFurniture(project,'side-table',{x:-9+(i%14)*1.3,z:-9+Math.floor(i/14)*1.3});
    await btn('Export').click();const start=performance.now();await p.locator('input[type=file]').setInputFiles({name:'stress.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(validateProject(project)))});await expect(p.locator('.rp-dialog')).toHaveCount(0);await p.waitForTimeout(200);const importMs=performance.now()-start;
    const canvas=p.locator('.rp-viewport canvas');await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();await p.evaluate(()=>window.__frames=[]);await p.mouse.move(box.x+box.width*0.9,box.y+box.height*0.1);await p.mouse.down();
    for(let i=0;i<20;i++)await p.mouse.move(box.x+box.width*0.9-i*3,box.y+box.height*0.1+i,{steps:1});await p.mouse.up();await p.waitForTimeout(600);
    const data=await p.evaluate(()=>({frames:window.__frames,resources:window.__resources,heap:performance.memory?.usedJSHeapSize}));const sorted=data.frames.toSorted((a,b)=>a-b);
    result.samples.push({count,importMs,renderedCallbacks:sorted.length,medianCallbackCpuMs:sorted[Math.floor(sorted.length/2)]??null,p95CallbackCpuMs:sorted[Math.floor(sorted.length*0.95)]??null,resources:data.resources,heap:data.heap});
  }
  const before=await p.evaluate(()=>({...window.__resources}));
  // Repeated project redraws must retire their old GPU buffers.
  for(let i=0;i<12;i++)await btn('Grid').click();await p.waitForTimeout(300);const after=await p.evaluate(()=>({...window.__resources}));
  result.resourceCycles={before,after,cycles:12};
}finally{await b.close();fs.writeFileSync('.audit/room/performance.json',JSON.stringify(result,null,2));}
console.log(JSON.stringify(result,null,2));
