import {chromium,expect} from '@playwright/test';
import fs from 'node:fs';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe'});
const page=await browser.newPage({viewport:{width:1440,height:1100}}),base=process.env.BOOK_URL||'http://127.0.0.1:3196';
fs.mkdirSync('public/examples/book',{recursive:true});fs.mkdirSync('.audit/book',{recursive:true});
const button=name=>page.getByRole('button',{name,exact:true}),label=name=>page.getByLabel(name,{exact:true});
try{
  page.on('pageerror',e=>console.error(e));await page.addInitScript(()=>localStorage.setItem('threemelo-consent','{"analytics":false}'));
  await page.goto(base+'/book-cover-mockup-generator/');await button('Start 3D preview').click();await expect(button('Export mockup')).toBeEnabled({timeout:90000});await page.waitForTimeout(600);
  async function capture(file,w,h){await button('Export mockup').click();await label('Export format').selectOption('webp');await label('Image width (px)').fill(String(w));await label('Image height (px)').fill(String(h));const promise=page.waitForEvent('download');await button('Download WEBP').click();await(await promise).saveAs(`public/examples/book/${file}.webp`);await button('Close dialog').click();}
  await capture('default',1000,850);await capture('hardcover',600,450);
  await page.locator('.bk-panel>summary',{hasText:'Book type & mockup presets'}).click();for(const [id,name]of [['stack','Stack of books'],['combo','Book & tablet']]){await button(name).click();await page.waitForTimeout(300);await capture(id,600,450);}
  await button('Try Sample').click();await page.waitForTimeout(300);await page.screenshot({path:'.audit/book/desktop-draft.png',fullPage:false});
  const images=['hardcover','stack','combo'].map(id=>'data:image/webp;base64,'+fs.readFileSync(`public/examples/book/${id}.webp`).toString('base64'));
  await page.setViewportSize({width:1200,height:630});await page.setContent(`<html><body style="margin:0;background:#0b0f19;color:#f8fafc;font-family:Arial,sans-serif"><main style="padding:34px 55px"><p style="font-size:20px;letter-spacing:4px;color:#c4b5fd">THREEMELO</p><h1 style="font-size:48px;letter-spacing:-1.8px;margin:22px 0 12px">Your cover. A whole new dimension.</h1><p style="font-size:24px;color:#c3cbd9">Free 3D book cover mockup generator</p><div style="display:flex;gap:16px;margin-top:28px">${images.map(src=>`<img src="${src}" width="352" height="264" style="border-radius:12px">`).join('')}</div><p style="font-size:19px;color:#c3cbd9">Hardcover · Paperback · Ebook · Private browser processing · No watermark</p></main></body></html>`);await page.screenshot({path:'public/social/book-cover-mockup-generator.png'});
  console.log('Generated four actual scene exports and the 1200 × 630 social image.');
}finally{await browser.close();}

