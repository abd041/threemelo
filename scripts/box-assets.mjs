import {chromium,expect} from '@playwright/test';
import fs from 'node:fs';
const base=process.env.BOX_URL||'http://127.0.0.1:4211',dir='public/box/examples';fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe'}),context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true}),page=await context.newPage();
await page.addInitScript(()=>localStorage.setItem('threemelo-consent','{"analytics":false}'));page.on('dialog',d=>d.accept());
await page.goto(base+'/box-mockup-generator/');await page.getByRole('button',{name:'Start 3D preview',exact:true}).click();await expect(page.locator('.bx-canvas canvas')).toBeVisible({timeout:60000});
for(let i=0;i<12;i++){await page.evaluate(index=>window.dispatchEvent(new CustomEvent('box-example',{detail:index})),i);await page.waitForTimeout(300);await page.getByRole('button',{name:'Export',exact:true}).click();await page.getByLabel('Image format',{exact:true}).selectOption('webp');for(const label of ['Export width (px)','Export height (px)']){await page.getByLabel(label,{exact:true}).fill('720');await page.getByLabel(label,{exact:true}).press('Tab');}const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download WEBP',exact:true}).click();const d=await pending;await d.saveAs(`${dir}/${i}.webp`);await page.getByRole('button',{name:'Close dialog',exact:true}).click();console.log('Rendered original example',i);}
await browser.close();
