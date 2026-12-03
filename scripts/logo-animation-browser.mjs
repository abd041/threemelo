import {chromium, expect} from '@playwright/test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const base = process.env.LOGO_URL || 'http://127.0.0.1:4195', browser = await chromium.launch({headless: true, executablePath: process.env.CHROME_PATH || 'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe'}), report = {animations: [], errors: []};
try {
  const page = await browser.newPage({viewport: {width: 1440, height: 1000}}), button = name => page.getByRole('button', {name, exact: true}), label = name => page.getByLabel(name, {exact: true});
  page.on('pageerror', error => report.errors.push(error.message)); await page.addInitScript(() => localStorage.setItem('threemelo-consent', '{"analytics":false}')); await page.goto(base + '/3d-logo-generator/'); await expect(button('Export logo')).toBeEnabled({timeout: 60000}); await button('Animation studio').click(); await label('Animation duration (seconds)').fill('1');
  for (const animation of ['turntable', 'horizontal', 'vertical', 'float', 'bounce', 'orbit', 'reveal']) {
    await label('Animation').selectOption(animation); await page.waitForTimeout(300); await button('Play').click(); await page.waitForTimeout(animation === 'orbit' ? 2400 : 500);
    // Pause without scrolling away from the observed canvas.
    await button('Pause').evaluate(button => button.click()); await expect(button('Play')).toBeVisible();
    await button('Export logo').click(); await label('Export format').selectOption('png'); await label('Resolution preset').selectOption('512x512'); await label('Transparent image').check(); const promise = page.waitForEvent('download'); await button('Download PNG').click(); const path = `.audit/logo/animation-${animation}.png`; await (await promise).saveAs(path); await button('Close dialog').click();
    const occupancy = await page.evaluate(async data => { const image = new Image(); image.src = 'data:image/png;base64,' + data; await image.decode(); const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512; const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0); const pixels = ctx.getImageData(0, 0, 512, 512).data; let painted = 0; for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) painted++; return painted / (512 * 512); }, fs.readFileSync(path).toString('base64'));
    assert.ok(occupancy > .005 && occupancy < .6, animation + ' became blank or filled the whole frame'); report.animations.push({animation, occupancy});
  }
  await label('Animation').selectOption('turntable'); await label('Animation duration (seconds)').fill('12'); await label('Animation speed').fill('.25'); await page.waitForTimeout(300); await button('Export animation').click(); await label('Export format').selectOption('gif'); await button('Download GIF').click(); await expect(page.locator('.lg-dialog>.lg-status')).toContainText('at most 12 seconds'); report.durationLimit = '48-second request is rejected explicitly instead of silently accelerated or truncated'; assert.equal(report.errors.length, 0);
} finally { fs.writeFileSync('.audit/logo/animation-browser.json', JSON.stringify(report, null, 2)); await browser.close(); }
console.log(JSON.stringify(report, null, 2));
