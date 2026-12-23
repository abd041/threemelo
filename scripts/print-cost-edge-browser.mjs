import { chromium, webkit, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cubeBinary } from '../tests/fixtures/print-cost/geometry.mjs';

const base = process.env.COST_URL || 'http://127.0.0.1:4210';
const dir = '.audit/runs/print-cost';
fs.mkdirSync(dir, { recursive: true });
const checks = [], compatibility = [];

const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true });
await context.addInitScript(() => localStorage.setItem('threemelo-consent', '{"analytics":false}'));
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const button = name => page.getByRole('button', { name, exact: true });
let accept = true;
page.on('dialog', d => accept ? d.accept() : d.dismiss());
async function section(name) {
  const el = page.locator('summary').filter({ hasText: name }).first();
  if (!(await el.evaluate(e => e.parentElement.open))) await el.tap();
}

try {
  await page.goto(base + '/3d-printing-cost-calculator/');
  await expect(page.locator('.pc-sticky-mobile')).toBeVisible();
  await button('Business Pricing').tap();
  await expect(page.getByTestId('production-total')).toHaveText('$2.61');

  await section('2. Printer wear');
  await section('Printer presets & saved profiles');
  await page.locator('#pc-printer-profile-name').fill('Touch printer');
  await button('Save printer profile').tap();
  await page.locator('#pc-watts').fill('90');
  await button('Update printer').tap();
  await page.locator('#pc-watts').fill('300');
  await button('Load printer').tap();
  await expect(page.locator('#pc-watts')).toHaveValue('90');

  await section('Save, load & back up calculations');
  await page.locator('#pc-project').fill('Touch project');
  await button('Save calculation').tap();
  await page.locator('#pc-quantity').fill('3');
  await button('Update saved').tap();
  await page.locator('#pc-quantity').fill('5');
  await button('Load calculation').tap();
  await expect(page.locator('#pc-quantity')).toHaveValue('3');

  accept = false;
  await button('Clear history').tap();
  await expect(page.locator('#pc-saved-projects option')).toHaveCount(2);
  accept = true;
  await button('Clear history').tap();
  await expect(page.locator('#pc-saved-projects option')).toHaveCount(1);

  await page.locator('#pc-quantity').fill('7');
  accept = false;
  await button('Beginner PLA print').tap();
  await expect(page.locator('#pc-quantity')).toHaveValue('7');
  accept = true;
  await button('Beginner PLA print').tap();
  await expect(page.locator('#pc-project')).toHaveValue('PLA phone stand');
  checks.push('Mobile sticky bar, touch controls, printer/project update persists, destructive clear confirmation, cancel/accept replacing unsaved inputs');

  await button('Import Print File').tap();
  await page.locator('#pc-file').setInputFiles({ name: 'touch.stl', mimeType: 'application/octet-stream', buffer: Buffer.from(cubeBinary()) });
  await page.locator('#pc-stl-mode').selectOption('solid');
  await expect(button('Use estimated weight')).toBeEnabled();
  await button('Use estimated weight').tap();
  await expect(page.locator('#pc-mat-grams-0')).toHaveValue('1.24');

  await button('Reset defaults').tap();
  await button('Import Print File').tap();
  await expect(page.locator('.pc-import-review')).toHaveCount(0);

  await page.locator('#pc-file').setInputFiles('tests/fixtures/print-cost/prusa.gcode');
  await expect(button('Apply available metadata')).toBeEnabled();
  await button('Apply available metadata').tap();
  await expect(page.locator('#pc-mat-grams-0')).toHaveValue('100');
  await expect(page.locator('#pc-hours')).toHaveValue('5');

  await button('Import Print File').tap();
  await page.locator('#pc-file').setInputFiles('tests/fixtures/print-cost/missing-time.gcode');
  await expect(button('Apply available metadata')).toBeEnabled();
  await button('Apply available metadata').tap();
  await expect(page.locator('#pc-hours')).toHaveValue('5');
  await expect(page.locator('#pc-mat-grams-0')).toHaveValue('12');

  await button('Import Print File').tap();
  await page.locator('#pc-file').setInputFiles('tests/fixtures/print-cost/missing-material.gcode');
  await expect(button('Apply available metadata')).toBeEnabled();
  await button('Apply available metadata').tap();
  await expect(page.locator('#pc-mat-grams-0')).toHaveValue('12');
  await expect(page.locator('#pc-minutes')).toHaveValue('20');
  checks.push('Touch STL/G-code imports, reset clears import state, missing time and material preserve existing inputs');

  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(Error('Denied')) } }));
  await button('Copy summary').tap();
  await expect(page.getByRole('textbox', { name: 'Copyable summary', exact: true })).toHaveValue(/Production cost/);

  await button('Business Pricing').tap();
  await section('Customer quotation PDF');
  await page.locator('#pc-q-date').fill('2026-12-07');
  await page.locator('#pc-q-valid').fill('2026-01-01');
  await button('Download quotation PDF').tap();
  await expect(page.locator('.pc-notice')).toContainText('on or after');
  await page.locator('#pc-q-valid').fill('2026-12-31');
  const pending = page.waitForEvent('download');
  await button('Download quotation PDF').tap();
  await (await pending).saveAs(dir + '/touch-quote.pdf');
  checks.push('Clipboard denial fallback, invalid quotation date rejection, touch PDF download');

  // Existing G-code Viewer cross-tool transfer
  await page.goto(base + '/gcode-viewer/');
  await page.locator('input[type=file]').setInputFiles('tests/fixtures/print-cost/prusa.gcode');
  await expect(page.locator('.gc-cost')).toHaveAttribute('href', /#estimate=/);
  const href = await page.locator('.gc-cost').getAttribute('href');
  assert.ok(!href.includes('private'));
  await page.locator('.gc-cost').click();
  await expect(page.locator('.pc-transfer')).toContainText('5.000 hours');
  await button('Apply reviewed estimate').tap();
  await expect(page.locator('#pc-hours')).toHaveValue('5');
  checks.push('G-code Viewer upload and reviewed cross-tool duration transfer');

  assert.equal(errors.length, 0);
} finally {
  await browser.close();
  fs.writeFileSync(dir + '/edge-browser.json', JSON.stringify({ checks, errors }, null, 2));
}

for (const [name, type, options] of [['Edge', chromium, { channel: 'msedge' }], ['WebKit', webkit, {}]]) {
  let b;
  try {
    b = await type.launch({ headless: true, ...options });
    const p = await b.newPage();
    await p.addInitScript(() => localStorage.setItem('threemelo-consent', '{"analytics":false}'));
    await p.goto(base + '/3d-printing-cost-calculator/');
    await expect(p.getByTestId('production-total')).toHaveText('$2.61');
    await p.getByRole('button', { name: 'Business Pricing', exact: true }).click();
    await expect(p.getByTestId('production-total')).toHaveText('$2.61');
    await p.getByRole('button', { name: 'Import Print File', exact: true }).click();
    await p.locator('#pc-file').setInputFiles('tests/fixtures/print-cost/prusa.gcode');
    await expect(p.getByRole('button', { name: 'Apply available metadata', exact: true })).toBeEnabled();
    await p.getByRole('button', { name: 'Apply available metadata', exact: true }).click();
    const d = p.waitForEvent('download');
    await p.getByRole('button', { name: 'Download CSV', exact: true }).click();
    await (await d).saveAs(`${dir}/${name}-report.csv`);
    compatibility.push({ name, result: 'PASS', version: b.version() });
  } catch (e) {
    compatibility.push({ name, result: 'NOT VERIFIED', reason: e.message });
  } finally {
    await b?.close();
  }
}
fs.writeFileSync(dir + '/edge-browser.json', JSON.stringify({ checks, errors, compatibility }, null, 2));
console.log(JSON.stringify({ checks, compatibility }, null, 2));
