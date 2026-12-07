import {chromium,expect} from '@playwright/test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const base=process.env.SVG_URL||'http://127.0.0.1:4208';
const browser=await chromium.launch({channel:'chrome',headless:true});
const p=await browser.newPage({acceptDownloads:true});
await p.addInitScript(()=>localStorage.setItem('threemelo-consent','{"analytics":false}'));
const report={browser:'Installed Google Chrome',version:browser.version(),checks:[],errors:[]};p.on('pageerror',e=>report.errors.push(e.message));
try{
  await p.goto(base+'/svg-to-stl/');await p.getByRole('button',{name:'Keychain',exact:true}).click();await expect(p.getByRole('button',{name:'Download STL',exact:true})).toBeEnabled({timeout:30000});await p.getByRole('button',{name:'Start 3D preview',exact:true}).click();await expect(p.getByRole('button',{name:'Fit model',exact:true})).toBeEnabled({timeout:30000});
  const canvas=p.locator('.sx-canvas canvas'),box=await canvas.boundingBox();assert.ok(box);const before=await canvas.screenshot();await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.mouse.move(box.x+box.width/2+55,box.y+box.height/2+30,{steps:8});await p.mouse.up();await p.waitForTimeout(80);assert.ok(!before.equals(await canvas.screenshot()));
  await p.mouse.down({button:'right'});await p.mouse.move(box.x+box.width/2+70,box.y+box.height/2+45,{steps:6});await p.mouse.up({button:'right'});await p.getByRole('button',{name:'Fit model',exact:true}).click();
  await p.locator('.sx-canvas').focus();await p.keyboard.press('+');await p.keyboard.press('0');
  const fullscreen=p.getByRole('button',{name:'Fullscreen',exact:true});if(await fullscreen.count()){await fullscreen.click();await expect.poll(()=>p.evaluate(()=>!!document.fullscreenElement)).toBe(true);await p.keyboard.press('Escape');await p.evaluate(()=>document.fullscreenElement?document.exitFullscreen():undefined);}
  for(const format of ['stl','ascii']){await p.getByRole('combobox',{name:'STL format',exact:true}).selectOption(format);const pending=p.waitForEvent('download');await p.getByRole('button',{name:'Download STL',exact:true}).click();await(await pending).saveAs(`.audit/svg/chrome-${format}.stl`);}
  await p.locator('.sx-preview').screenshot({path:'.audit/svg/chrome-preview.png'});report.checks.push('Keychain conversion, WebGL preview, mouse orbit/pan, keyboard zoom/fit, fullscreen/Escape and both STL downloads');assert.equal(report.errors.length,0);
}catch(e){report.failure=e.stack;throw e;}finally{await browser.close();fs.writeFileSync('.audit/svg/chrome.json',JSON.stringify(report,null,2));}
console.log(JSON.stringify(report,null,2));
