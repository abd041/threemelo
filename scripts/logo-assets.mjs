import {chromium, expect} from '@playwright/test';
import fs from 'node:fs';
const browser = await chromium.launch({headless: true, executablePath: process.env.CHROME_PATH || 'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe'});
const page = await browser.newPage({viewport: {width: 1440, height: 1000}}), base = process.env.LOGO_URL || 'http://127.0.0.1:4195';
const button = name => page.getByRole('button', {name, exact: true}), label = name => page.getByLabel(name, {exact: true});
const settle = async () => { await page.waitForTimeout(700); await expect(button('Export logo')).toBeEnabled({timeout: 30000}); };
fs.mkdirSync('public/examples/logo', {recursive: true});
try {
  page.on('pageerror', error => console.error(error.message));
  await page.addInitScript(() => localStorage.setItem('threemelo-consent', JSON.stringify({analytics: false})));
  await page.goto(base + '/3d-logo-generator/'); await settle();
  async function capture(id, transparent = false) {
    await button('Export logo').click(); await label('Export format').selectOption('webp'); await label('Lock aspect ratio').uncheck(); await label('Image width (px)').fill('600'); await label('Image height (px)').fill('400'); await label('Transparent image').setChecked(transparent);
    const promise = page.waitForEvent('download'); await button('Download WEBP').click(); await (await promise).saveAs(`public/examples/logo/${id}.webp`); await button('Close dialog').click();
  }
  await button('Gold').click(); await settle(); await capture('gold');
  await label('Input mode').selectOption('text'); await label('Brand name').fill('Melo'); await button('Chrome').click(); await settle(); await capture('chrome');
  await label('Input mode').selectOption('templates'); await button('Geometric monogram').click(); await button('Matte Black').click(); await settle(); await capture('matte');
  await button('Color mosaic').click(); await settle(); await capture('multicolor');
  await button('Hex technology').click(); await button('Glass').click(); await settle(); await capture('glass');
  await button('Diamond').click(); await button('Amethyst').click(); await settle(); await capture('transparent', true);
  await button('Shield').click(); await button('Matte White').click(); await label('Enable bevel').uncheck(); await settle(); await capture('print');
  const images = ['gold', 'chrome', 'multicolor'].map(id => `data:image/webp;base64,${fs.readFileSync(`public/examples/logo/${id}.webp`).toString('base64')}`);
  await page.setViewportSize({width: 1200, height: 630});
  await page.setContent(`<html><body style="margin:0;background:#171824;color:#eeeaf6;font-family:Arial,sans-serif"><main style="padding:50px 60px"><p style="color:#c4adff;letter-spacing:3px;font-size:20px">THREEMELO</p><h1 style="font-size:58px;letter-spacing:-2px;margin:24px 0 12px">Give your logo another dimension.</h1><p style="font-size:24px;color:#c3bbd3">Free online 3D logo generator</p><div style="display:flex;gap:16px;margin-top:32px">${images.map(src => `<img src="${src}" width="349" height="233" style="border:1px solid #4b405e;border-radius:12px">`).join('')}</div><p style="color:#c3bbd3;font-size:20px">SVG · Images · Text · Materials · Local downloads</p></main></body></html>`);
  await page.screenshot({path: 'public/social/3d-logo-generator.png'});
  console.log('Created seven actual editor exports and a 1200 × 630 social image.');
} finally { await browser.close(); }
