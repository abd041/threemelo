import {chromium, expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base = process.env.LOGO_URL || 'http://127.0.0.1:4195', browser = await chromium.launch({headless: true, executablePath: process.env.CHROME_PATH || 'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe'}), report = {checks: [], errors: []};
try {
  for (const fallback of [false, true]) {
    const context = await browser.newContext({viewport: {width: 1440, height: 1000}}); await context.addInitScript(fallback => { localStorage.setItem('threemelo-consent', '{"analytics":false}'); if (fallback) Object.defineProperty(window, 'DecompressionStream', {value: undefined}); }, fallback);
    const page = await context.newPage(), requests = []; page.on('pageerror', e => report.errors.push(e.message)); page.on('request', r => { if (r.url().includes('/environments/')) requests.push(r.url()); });
    await page.goto(base + '/3d-logo-generator/'); await expect(page.getByRole('button', {name: 'Export logo', exact: true})).toBeEnabled({timeout: 30000}); await expect(page.locator('.lg-error')).toHaveCount(0); await page.waitForTimeout(500);
    assert.ok(requests.some(url => url.endsWith(fallback ? '/logo-studio.bin' : '/logo-studio.bin.gz')));
    report.checks.push(fallback ? 'Uncompressed lighting fallback renders without DecompressionStream' : 'Compressed local lighting renders normally');
    if (!fallback) { await page.screenshot({path: '.audit/logo/final-desktop.png'}); await page.setViewportSize({width: 390, height: 844}); await page.screenshot({path: '.audit/logo/final-mobile.png', fullPage: true}); }
    await context.close();
  }
  assert.equal(report.errors.length, 0);
} finally { fs.writeFileSync('.audit/logo/final-smoke.json', JSON.stringify(report, null, 2)); await browser.close(); }
console.log(JSON.stringify(report, null, 2));
