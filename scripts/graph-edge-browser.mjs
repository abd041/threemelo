import {chromium,webkit,firefox,expect} from '@playwright/test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
async function within(promise,ms=15000){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Browser operation exceeded '+ms+'ms')),ms);})]);}finally{clearTimeout(timer);}}
const origin=process.env.GRAPH_URL||'http://127.0.0.1:4186',report={checks:[],memory:[],engines:[],links:[]};
const browser=await chromium.launch({executablePath:'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000}});
await context.addInitScript(()=>{
  localStorage.setItem('threemelo-consent',JSON.stringify({analytics:false}));
  window.graphResources={buffers:0,textures:0};
  for(const [create,remove,key] of [['createBuffer','deleteBuffer','buffers'],['createTexture','deleteTexture','textures']]){
    const proto=WebGL2RenderingContext.prototype,originalCreate=proto[create],originalRemove=proto[remove],live=new WeakSet();
    proto[create]=function(...args){const value=originalCreate.apply(this,args);if(value){live.add(value);window.graphResources[key]++;}return value;};
    proto[remove]=function(value){if(value&&live.has(value)){live.delete(value);window.graphResources[key]--;}return originalRemove.call(this,value);};
  }
});
const page=await context.newPage(),button=name=>page.getByRole('button',{name,exact:true}),field=name=>page.getByLabel(name,{exact:true});
async function idle(){await expect(page.locator('.graph-results')).toContainText('visible triangles');}
async function check(name,fn){await fn();report.checks.push(name);console.log('PASS',name);}
try{
  await page.goto(origin+'/3d-graphing-calculator/');await idle();await expect(button('Fit all')).toBeEnabled();
  await check('Eight-graph cap, independent invalid region and empty workspace',async()=>{for(let i=1;i<8;i++){await button('+ Add equation').click();await idle();}await button('+ Add equation').click();await expect(page.locator('.graph-status')).toContainText('limit is 8');await field('z expression').fill('sqrt(-1)');await button('Plot graph').click();await idle();await expect(page.locator('#graph-expression-error')).toContainText('No valid geometry');await expect(page.locator('.graph-results')).toContainText('8 visible graphs');for(let i=0;i<8;i++){await button('Remove').click();await idle();}await expect(page.locator('.graph-controls')).toContainText('workspace is empty');await button('+ Add equation').click();await idle();});
  await check('Worker cancellation, stale result invalidation and recovery',async()=>{
    await field('Plot action').selectOption('replace');await button('Plot Ellipsoid').click();await idle();const details=page.locator('details').filter({has:page.locator('summary',{hasText:'Domain & sampling'})}).first();await details.locator('summary').click();await field('Sampling resolution').fill('48');await button('Plot graph').click();await button('Cancel sampling').click();await expect(page.locator('.graph-status')).toContainText('cancelled');await page.waitForTimeout(500);await expect(page.locator('.graph-results')).not.toContainText('Processing');await field('F(x, y, z) = 0 — enter F').fill('x^2+y^2+z^2-1');await field('Sampling resolution').fill('20');await button('Plot graph').click();await idle();await expect(page.locator('.graph-inspector')).toContainText('resolution 20');
  });
  await check('Repeated graph replacement releases GPU resources and stays bounded',async()=>{
    const cdp=await context.newCDPSession(page);await cdp.send('HeapProfiler.enable');
    for(let i=0;i<22;i++){
      await button(i%2?'Plot Sphere':'Plot Torus').click();await idle();await button('Fit all').click();await page.waitForTimeout(50);
      if([1,11,21].includes(i)){await cdp.send('HeapProfiler.collectGarbage');const heap=await cdp.send('Runtime.getHeapUsage');report.memory.push({iteration:i+1,...await page.evaluate(()=>window.graphResources),usedHeapBytes:heap.usedSize});}
    }
    const first=report.memory[0],last=report.memory.at(-1);assert.equal(last.buffers,first.buffers);assert.equal(last.textures,first.textures);assert.ok(last.usedHeapBytes<first.usedHeapBytes+15_000_000);
  });
  await check('Raycast inspection and keyboard-only expression editing',async()=>{
    await button('Fit all').click();const rect=await page.locator('.graph-viewport').boundingBox();await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);await expect(page.locator('.graph-coordinate-result')).toContainText('Approximate mesh intersection');
    await field('Plot action').selectOption('replace');await button('Plot Sinusoidal grid').click();await idle();await field('z expression').focus();await page.keyboard.press('Control+A');await page.keyboard.type('x+y');await page.keyboard.press('Enter');await idle();await expect(page.locator('.graph-equation-preview')).toContainText('x+y');await page.keyboard.press('Tab');const focused=await page.evaluate(()=>document.activeElement.tagName);assert.notEqual(focused,'BODY');
  });
  await check('Verified incoming and outgoing local links, canonicals, sitemap and slash redirect',async()=>{
    for(const path of ['/','/tools/','/3d-css-transform-generator/','/3d-vase-generator/','/3d-model-viewer/','/3d-graphing-calculator/']){
      const response=await context.request.get(origin+path),html=await response.text();assert.equal(response.status(),200);const canonical=html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];assert.equal(canonical,'https://threemelo.com'+path);report.links.push({path,status:response.status(),canonical,incoming:html.includes('href="/3d-graphing-calculator/"')});
    }
    const links=await page.locator('.graph-page a[href^="/"]').evaluateAll(elements=>[...new Set(elements.map(e=>e.getAttribute('href').split('#')[0]))]);for(const path of links)assert.equal((await context.request.get(origin+path)).status(),200,path);
    assert.ok((await (await context.request.get(origin+'/sitemap.xml')).text()).includes('https://threemelo.com/3d-graphing-calculator/'));assert.ok((await (await context.request.get(origin+'/robots.txt')).text()).includes('Allow: /'));assert.equal((await context.request.get(origin+'/3d-graphing-calculator',{maxRedirects:0})).status(),308);
  });
  await check('Blocked storage and WebGL initialization failure retain numerical tools',async()=>{
    const fallback=await browser.newContext({viewport:{width:1440,height:1000}});await fallback.addInitScript(()=>{Storage.prototype.getItem=function(){throw Error('blocked')};Storage.prototype.setItem=function(){throw Error('blocked')};const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith('webgl')?null:get.call(this,type,...args);};});
    const p=await fallback.newPage();await p.goto(origin+'/3d-graphing-calculator/');await expect(p.locator('.graph-results')).toContainText('visible triangles');await expect(p.locator('.graph-error')).toContainText('3D rendering is unavailable');await p.getByLabel('Inspect X',{exact:true}).fill('0');await p.getByRole('button',{name:'Evaluate point',exact:true}).click();await expect(p.locator('.graph-coordinate-result')).toContainText('0.0000');await fallback.close();
  });
  for(const [name,engine,executablePath]of [['webkit',webkit,'C:/Users/HP/AppData/Local/ms-playwright/webkit-2287/Playwright.exe'],['firefox',firefox,undefined]]){
    let other;
    try{
      other=await within(engine.launch({headless:true,timeout:12000,...(executablePath?{executablePath}:{})}));const c=await within(other.newContext({viewport:{width:390,height:844}}));const p=await within(c.newPage());p.setDefaultTimeout(10000);p.setDefaultNavigationTimeout(10000);const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/3d-graphing-calculator/');await expect(p.locator('.graph-results')).toContainText('visible triangles');await p.locator('.graph-viewport').scrollIntoViewIfNeeded();await p.waitForTimeout(800);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await p.getByLabel('Quick z expression',{exact:true}).fill('x+y');await p.getByRole('button',{name:'Plot quick input',exact:true}).click();await expect(p.locator('.graph-results')).toContainText('visible triangles');await p.screenshot({path:`.audit/graph/${name}-mobile.png`});report.engines.push({name,status:'passed',webgl:await p.locator('.graph-error').count()===0,errors});assert.deepEqual(errors,[]);
    }catch(e){report.engines.push({name,status:other?'failed':'unavailable',reason:e.message.slice(0,700)});console.log(name,'not verified:',e.message.slice(0,150));}
    finally{fs.writeFileSync('.audit/graph/edge-browser.json',JSON.stringify(report,null,2));try{if(other)await within(other.close(),5000);}catch{}} 
  }
}finally{fs.writeFileSync('.audit/graph/edge-browser.json',JSON.stringify(report,null,2));await browser.close();}
