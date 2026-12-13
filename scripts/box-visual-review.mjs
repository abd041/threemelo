import {chromium, expect} from '@playwright/test';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const browser = await chromium.launch({executablePath: process.env.CHROME_PATH || 'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe'});
const base = process.env.BOX_URL || 'http://127.0.0.1:4210';
const dir = '.audit/box/final';
const report = {checks: [], errors: []};
try {
  const page = await browser.newPage({viewport: {width: 1440, height: 1050}});
  page.on('pageerror', error => report.errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('threemelo-consent', '{"analytics":false}'));
  await page.goto(base + '/box-mockup-generator/');
  await page.screenshot({path: dir + '/launch-viewport.png'});
  await page.getByRole('button', {name: 'Start 3D preview', exact: true}).click();
  await expect(page.getByRole('button', {name: 'Fit model', exact: true})).toBeEnabled({timeout: 60000});
  await page.locator('.bx-studio').screenshot({path: dir + '/desktop-workspace.png'});
  await page.locator('.bx-gallery img').evaluateAll(async images => {
    await Promise.all(images.map(async image => { image.loading = 'eager'; await image.decode(); }));
  });
  // Hide the fixed site header only during this tall element capture.
  await page.locator('.bx-gallery').screenshot({path: dir + '/example-gallery.png', style: 'header { visibility: hidden !important; }'});
  await page.getByRole('button', {name: 'Switch to light theme', exact: true}).click();
  await page.locator('.bx-studio').screenshot({path: dir + '/light-workspace.png'});
  await page.getByRole('button', {name: 'Switch to dark theme', exact: true}).click();
  await page.setViewportSize({width: 390, height: 844});
  await page.locator('.bx-stage').evaluate(element => element.scrollIntoView({block: 'center'}));
  await page.screenshot({path: dir + '/mobile-viewport.png'});
  await page.setViewportSize({width: 844, height: 390});
  await page.locator('.bx-stage').scrollIntoViewIfNeeded();
  await page.screenshot({path: dir + '/landscape-viewport.png'});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  report.checks.push('Actual launch, desktop workspace, all 12 decoded gallery images, light theme, portrait and landscape screenshots; landscape has no horizontal overflow');
  assert.equal(report.errors.length, 0);
} finally {
  await browser.close();
  fs.writeFileSync(dir + '/visual-review.json', JSON.stringify(report, null, 2));
}
