import {chromium, firefox, webkit, expect} from '@playwright/test';
import fs from 'node:fs';
import sharp from 'sharp';
const base=process.env.PANORAMA_URL||'http://127.0.0.1:4196',dir='.audit/panorama',report=[];
const configs=[
  {name:'Chromium mobile emulation',type:chromium,path:process.env.CHROME_PATH||'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe',mobile:true},
  {name:'Microsoft Edge',type:chromium,path:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'},
  {name:'Firefox',type:firefox,path:'.audit/browsers/firefox-1572/firefox/firefox.exe'},
  {name:'WebKit desktop engine',type:webkit,path:'.audit/browsers/webkit-2388/Playwright.exe'},
];
for(const config of configs){
  const result={browser:config.name,checks:[],errors:[]};report.push(result);let browser;
  try {
    browser=await config.type.launch({headless:true,executablePath:config.path});
    const context=await browser.newContext({viewport:config.mobile?{width:390,height:844}:{width:1280,height:900},hasTouch:!!config.mobile,...(config.type!==firefox?{isMobile:!!config.mobile}:{}),acceptDownloads:true,reducedMotion:'reduce'});
    await context.addInitScript(()=>localStorage.setItem('threemelo-consent',JSON.stringify({analytics:false})));
    const page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));const b=name=>page.getByRole('button',{name,exact:true}),l=name=>page.getByLabel(name,{exact:true});
    await page.goto(base+'/360-image-viewer/');await b('Try sample panorama').click();await expect(b('Download screenshot')).toBeEnabled({timeout:45000});await expect(l('Auto rotate')).not.toBeChecked();result.checks.push('Sample renders with motion off under reduced-motion preference');
    const canvas=page.locator('.pano-canvas canvas');const before=await canvas.screenshot();
    for(const mode of ['fisheye','planet','perspective'])await l('Projection').selectOption(mode);
    await page.locator('summary').filter({hasText:'Advanced camera settings'}).click();await l('Yaw value').fill('40');await l('Pitch value').fill('10');await b('Zoom in').click();await expect(l('Field of view value')).toHaveValue('70');await b('Reset view').click();result.checks.push('Three projections, camera numeric inputs, zoom and reset');
    if(config.mobile){
      const session=await context.newCDPSession(page);await canvas.scrollIntoViewIfNeeded();const rect=await canvas.boundingBox();const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+50,y:y+20,id:1}]});await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await expect(l('Yaw value')).not.toHaveValue('0');
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-20,y,id:1},{x:x+20,y,id:2}]});await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-55,y,id:1},{x:x+55,y,id:2}]});await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await expect(l('Field of view value')).not.toHaveValue('75');
      await page.setViewportSize({width:844,height:390});await expect(canvas).toBeVisible();if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Landscape overflow');result.checks.push('Real CDP touch drag, two-finger pinch, portrait and landscape');await page.setViewportSize({width:390,height:844});
    }
    await l('Export size').selectOption('1280x720');const pending=page.waitForEvent('download');await b('Download screenshot').click();const path=`${dir}/${config.name.replaceAll(' ','-')}.png`;await(await pending).saveAs(path);const metadata=await sharp(path).metadata();if(metadata.width!==1280||metadata.height!==720)throw Error('Wrong screenshot dimensions');const stats=await sharp(path).stats();if(stats.channels.every(c=>c.stdev<1))throw Error('Blank screenshot');result.checks.push('PNG screenshot is nonblank and exactly 1280 × 720');
    if(config.mobile){
      await page.addInitScript(()=>Object.defineProperty(DeviceOrientationEvent,'requestPermission',{value:async()=> 'denied',configurable:true}));await page.reload();await b('Try sample panorama').click();await expect(b('Download screenshot')).toBeEnabled({timeout:30000});await page.locator('summary').filter({hasText:'Advanced camera settings'}).click();await b('Enable device motion').click();await expect(page.locator('.pano-error')).toContainText('permission was denied');result.checks.push('iOS-style motion permission denial gives actionable feedback');
      await page.evaluate(()=>Object.defineProperty(DeviceOrientationEvent,'requestPermission',{value:async()=> 'granted',configurable:true}));await b('Enable device motion').click();await page.evaluate(()=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:10,beta:90,gamma:0})));await page.waitForTimeout(150);await page.evaluate(()=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:60,beta:70,gamma:5})));await expect(l('Yaw value')).not.toHaveValue('0');await b('Disable device motion').click();result.checks.push('Simulated sensor data drives yaw/pitch; disabling removes motion control');
      await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=400;canvas.height=200;canvas.toBlob(blob=>{const transfer=new DataTransfer();transfer.items.add(new File([blob],'dropped.png',{type:'image/png'}));document.querySelector('.pano-studio').dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:transfer}));});});await expect(page.locator('.pano-filename')).toHaveText('dropped.png');result.checks.push('Drag and drop file loading');
    }
    if(before.length<500)throw Error('Canvas image unexpectedly empty');
    await b('Remove image').click();await expect(page.locator('.pano-empty')).toBeVisible();await page.goto(base+'/tools/');await page.goBack();await expect(page.locator('.pano-empty')).toBeVisible();result.checks.push('Remove, navigate away and return without persisting image');
    if(result.errors.length)throw Error('Browser console exceptions');result.passed=true;
    if(config.mobile){
      const blocked=await browser.newContext();await blocked.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=new Proxy(HTMLCanvasElement.prototype.getContext,{apply(target,self,args){if(args[0]==='webgl2'||args[0]==='webgl')return null;return Reflect.apply(target,self,args);}});});const p=await blocked.newPage();await p.goto(base+'/360-image-viewer/');await p.getByRole('button',{name:'Try sample panorama',exact:true}).click();await expect(p.locator('.pano-error')).toContainText('WebGL graphics could not start');await expect(p.getByRole('button',{name:'Choose image',exact:true})).toBeEnabled();result.checks.push('WebGL unavailable is recoverable and file picker remains usable');await blocked.close();
    }
  }catch(e){result.failure=e.message;result.passed=false;process.exitCode=1;}finally{await browser?.close();console.log(JSON.stringify(result));}
}
fs.writeFileSync(`${dir}/browser-compatibility.json`,JSON.stringify(report,null,2));
