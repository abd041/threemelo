import {chromium} from '@playwright/test';
import fs from 'node:fs';
fs.mkdirSync('.audit/shirt',{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe',headless:true});
try{const page=await browser.newPage({viewport:{width:1440,height:1080}});await page.addInitScript(()=>localStorage.setItem('threemelo-consent',JSON.stringify({analytics:false})));await page.goto('http://127.0.0.1:4193/t-shirt-mockup-generator/');await page.waitForTimeout(2200);await page.screenshot({path:'.audit/shirt/before-desktop.png',fullPage:true});fs.writeFileSync('.audit/shirt/before.json',JSON.stringify({title:await page.title(),words:(await page.locator('article').innerText()).split(/\s+/).length},null,2));}finally{await browser.close();}
