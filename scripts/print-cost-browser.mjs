import { chromium, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cubeBinary, cubeAscii } from '../tests/fixtures/print-cost/geometry.mjs';
import { defaultInput, calculate, money } from '../lib/print-cost/engine.ts';

const base = process.env.COST_URL || 'http://127.0.0.1:4210';
const dir = '.audit/runs/print-cost';
fs.mkdirSync(dir, { recursive: true });
const report = { checks: [], widths: [], accessibility: [], errors: [], consoleErrors: [], external: [], downloads: [], links: [] };

const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  acceptDownloads: true,
  permissions: ['clipboard-read', 'clipboard-write'],
});
await context.addInitScript(() => localStorage.setItem('threemelo-consent', '{"analytics":false}'));
const page = await context.newPage();
page.on('pageerror', e => report.errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') report.consoleErrors.push(m.text()); });
page.on('request', r => {
  if (!r.url().startsWith(base) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) report.external.push(r.url());
});
page.on('dialog', d => d.accept());

const button = name => page.getByRole('button', { name, exact: true });
const total = () => page.getByTestId('production-total');
const fillId = async (id, value) => { await page.locator('#' + id).fill(String(value)); };
async function section(prefix) {
  const summary = page.locator('summary').filter({ hasText: prefix }).first();
  if (!(await summary.evaluate(s => s.parentElement.open))) await summary.click();
}
async function download(name, file) {
  const pending = page.waitForEvent('download');
  await button(name).click();
  const d = await pending;
  await d.saveAs(dir + '/' + file);
  const bytes = fs.readFileSync(dir + '/' + file);
  report.downloads.push({ name, filename: d.suggestedFilename(), bytes: bytes.length });
  return bytes;
}
async function checkCost(s) {
  const r = calculate(s);
  await expect(total()).toHaveText(money(r.production, s.currency));
  await expect(page.getByTestId('unit-cost')).toHaveText(money(r.unitCost, s.currency));
  if (s.level === 'advanced') {
    await expect(page.getByTestId('selling-price')).toHaveText(money(r.price, s.currency));
    await expect(page.getByTestId('net-profit')).toHaveText(money(r.profit, s.currency));
  }
}

try {
  await page.goto(base + '/3d-printing-cost-calculator/');
  await expect(total()).toHaveText('$2.61');
  report.initialScripts = await page.evaluate(() =>
    performance.getEntriesByType('resource').filter(r => r.name.includes('.js')).map(r => ({ url: new URL(r.name).pathname, bytes: r.encodedBodySize })),
  );
  await page.screenshot({ path: dir + '/quick-desktop.png', fullPage: true });
  await page.screenshot({ path: dir + '/quick-viewport.png' });

  // Quick estimate inputs + invalid draft state
  const s = defaultInput();
  s.materials[0].grams = 200; s.materials[0].priceKg = 30; s.hours = 3; s.minutes = 30; s.electricityRate = 0.2; s.quantity = 2;
  await fillId('pc-mat-grams-0', 200);
  await fillId('pc-mat-price-0', 30);
  await fillId('pc-hours', 3);
  await fillId('pc-minutes', 30);
  await fillId('pc-electricityRate', 0.2);
  await fillId('pc-quantity', 2);
  await checkCost(s);

  await fillId('pc-mat-grams-0', '');
  await expect(page.locator('#pc-mat-grams-0')).toHaveAttribute('aria-invalid', 'true');
  await expect(button('Download CSV')).toBeDisabled();
  await expect(total()).toHaveCount(0);
  await fillId('pc-mat-grams-0', 200);

  // Business Pricing (no hidden cost jump!) + wear, labor, waste, failure, margin, fees, multi-material
  await button('Business Pricing').click();
  s.level = 'advanced';
  await checkCost(s);
  await section('2. Printer wear');
  await fillId('pc-purchase', 800); s.purchase = 800;
  await fillId('pc-residual', 200); s.residual = 200;
  await section('3. Labor, packaging');
  await fillId('pc-laborItemMinutes', 10); s.laborItemMinutes = 10;
  await section('4. Failed prints');
  await fillId('pc-wasteRate', 5); s.wasteRate = 0.05;
  await fillId('pc-failureRate', 10); s.failureRate = 0.1;
  await section('5. Selling price');
  await page.locator('#pc-pricing').selectOption('margin'); s.pricing = 'margin';
  await fillId('pc-marginRate', 20); s.marginRate = 0.2;
  await fillId('pc-marketplaceRate', 10); s.marketplaceRate = 0.1;
  await section('1. Batch, plate');
  await fillId('pc-itemsPerJob', 2); s.itemsPerJob = 2;
  await checkCost(s);

  await fillId('pc-failureRate', 100);
  await expect(button('Download CSV')).toBeDisabled();
  await fillId('pc-failureRate', 10);
  await checkCost(s);

  await button('+ Add another filament / color').click();
  await page.locator('#pc-mat-type-1').selectOption('PETG');
  await fillId('pc-mat-grams-1', 50);
  await fillId('pc-mat-price-1', 40);
  s.materials.push({ ...s.materials[0], id: 'row2', material: 'PETG', grams: 50, priceKg: 40, density: 1.27 });
  await checkCost(s);
  await button('Remove material 2').click();
  s.materials.pop();
  await checkCost(s);

  // Mode preservation
  await button('Quick Estimate').click(); s.level = 'quick'; await checkCost(s);
  await button('Business Pricing').click(); s.level = 'advanced'; await checkCost(s);
  report.checks.push('Quick calculator, zero hidden mode-switch jump, Business wear/labor/waste/failure/margin/fees, multi-material, batch scope, mode preservation');

  // Resin mode workflow
  await button('Resin (SLA / MSLA)').click();
  await expect(page.locator('#pc-resinMl')).toBeVisible();
  await button('Filament (FDM / FFF)').click();
  await checkCost(s);
  report.checks.push('Resin mode toggle preserves FDM state cleanly');

  // Printer presets & saved profiles
  await section('2. Printer wear');
  await section('Printer presets & saved profiles');
  await fillId('pc-preset-search', 'MK4S');
  await button('Original Prusa MK4S — PLA · 80 W').click();
  await expect(page.locator('#pc-watts')).toHaveValue('80');
  s.watts = 80; s.purchase = 799; s.lifetime = 4500;
  await fillId('pc-printer-profile-name', 'My printer');
  await button('Save printer profile').click();
  await fillId('pc-watts', 200);
  await button('Load printer').click();
  await expect(page.locator('#pc-watts')).toHaveValue('80');
  await fillId('pc-printer-profile-name', 'Renamed printer');
  await button('Rename printer').click();
  await expect(page.locator('#pc-saved-printers')).toContainText('Renamed printer');
  await button('Delete printer').click();

  // Save/load/rename/delete project + CSV + vector PDF + Unicode quotation PDF
  await fillId('pc-project', 'Browser test project'); s.project = 'Browser test project';
  await section('Save, load & back up calculations');
  await button('Save calculation').click();
  const selected = await page.locator('#pc-saved-projects').inputValue();
  await page.reload();
  await button('Business Pricing').click();
  await section('Save, load & back up calculations');
  await page.locator('#pc-saved-projects').selectOption(selected);
  await button('Load calculation').click();
  await checkCost(s);
  await page.locator('#pc-saved-projects').selectOption(selected);
  await fillId('pc-project', 'Renamed project'); s.project = 'Renamed project';
  await button('Rename').click();
  await expect(page.locator('#pc-saved-projects')).toContainText('Renamed project');

  await button('Copy summary').click();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Renamed project/);

  await button('Copy share link').click();
  const sharedLink = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(sharedLink.includes('#share=') && !sharedLink.includes('Renamed project'), 'Share link must omit project/PII');

  const csv = await download('Download CSV', 'report.csv');
  assert.ok(csv.toString().includes('"production","' + calculate(s).production + '"'));
  const internal = await download('Internal cost PDF', 'internal.pdf');
  assert.equal(internal.subarray(0, 8).toString(), '%PDF-1.4');
  assert.ok(internal.toString('latin1').includes('/BaseFont /Helvetica'), 'WinAnsi PDF uses selectable vector text');

  await section('Customer quotation PDF');
  await fillId('pc-q-business', 'Maker Studio 工作室');
  await fillId('pc-q-customer', 'Private customer');
  await fillId('pc-q-ref', 'Q-001');
  await page.locator('#pc-q-notes').fill('A wrapped quotation note with a verylongunbrokentexttoken'.repeat(90));
  const pdf = await download('Download quotation PDF', 'quote.pdf');
  assert.equal(pdf.subarray(0, 8).toString(), '%PDF-1.4');
  assert.ok((pdf.toString('latin1').match(/\/Type \/Page\b/g) || []).length >= 2);
  assert.ok(!(await page.evaluate(() => localStorage.getItem('threemelo-print-cost-v1'))).includes('Private customer'));

  await page.locator('#pc-saved-projects').selectOption(selected);
  await button('Delete').click();
  await expect(page.locator('#pc-saved-projects option')).toHaveCount(1);
  report.checks.push('Printer/project CRUD, non-PII share link, CSV, selectable vector PDF, multipage Unicode quotation fallback, zero customer PII in storage');

  // Local file import: STL (solid & shell+infill), G-code fixtures, sample 3MF, invalid & corrupted files
  await button('Import Print File').click();
  await page.locator('#pc-file').setInputFiles({ name: 'private-cube.stl', mimeType: 'application/octet-stream', buffer: Buffer.from(cubeBinary()) });
  await expect(page.locator('.pc-import-review')).toContainText('1.240 g estimated solid weight');
  await page.locator('#pc-stl-mode').selectOption('solid');
  await button('Use estimated weight').click();
  await expect(page.locator('#pc-mat-grams-0')).toHaveValue('1.24');

  await button('Import Print File').click();
  await page.locator('#pc-file').setInputFiles({ name: 'ascii.stl', mimeType: 'text/plain', buffer: Buffer.from(cubeAscii()) });
  await expect(page.locator('.pc-import-review')).toContainText('ASCII STL');
  await button('Clear file').click();

  for (const name of ['prusa', 'cura', 'orca', 'bambu', 'missing-material', 'missing-time']) {
    await page.locator('#pc-file').setInputFiles('tests/fixtures/print-cost/' + name + '.gcode');
    await expect(page.locator('.pc-import-review')).toBeVisible({ timeout: 10000 });
    await button('Apply available metadata').click();
    await button('Import Print File').click();
  }
  await button('Try sample 2-plate 3MF').click();
  await expect(page.locator('.pc-import-review')).toContainText('Plate 1 — Enclosure Lid');
  await button('Apply selected plates').click();

  await button('Import Print File').click();
  await page.locator('#pc-file').setInputFiles({ name: 'bad.stl', mimeType: 'text/plain', buffer: Buffer.from('bad') });
  await expect(page.locator('.pc-import [role=alert]')).toBeVisible();
  await button('Clear file').click();
  await page.locator('#pc-file').setInputFiles({ name: 'bad.bgcode', mimeType: 'application/octet-stream', buffer: Buffer.from([0, 1, 2]) });
  await expect(page.locator('.pc-import [role=alert]')).toContainText('BGCODE');
  await button('Clear file').click();

  await button('Business Pricing').click();
  await page.screenshot({ path: dir + '/advanced-desktop.png', fullPage: true });
  report.checks.push('STL solid & shell/infill, G-code fixtures, multi-plate 3MF sample, invalid STL & BGCODE rejection');

  // Responsive overflow check across 10 widths including required 320, 375, 390, 768, 1024, 1440, 1920
  for (const width of [320, 360, 375, 390, 414, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(80);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    report.widths.push({ width, overflow });
    assert.equal(overflow, false, `overflow at ${width}`);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });

  // Accessibility (WCAG 2.2 AA dark & light)
  await page.locator('.pc-guide h2').first().scrollIntoViewIfNeeded();
  for (const theme of ['dark', 'light']) {
    await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
    await page.waitForTimeout(350);
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    report.accessibility.push({ theme, violations: axe.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ target: n.target, message: n.failureSummary })) })) });
  }
  assert.ok(report.accessibility.every(a => a.violations.length === 0), 'axe violations: ' + JSON.stringify(report.accessibility));

  // SEO & schema checks
  assert.equal(await page.title(), '3D Print Cost Calculator – Free Printing Price Estimator | ThreeMelo');
  assert.equal(await page.locator('h1').count(), 1);
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), 'https://threemelo.com/3d-printing-cost-calculator/');
  for (const text of await page.locator('script[type="application/ld+json"]').allTextContents()) JSON.parse(text);
  const html = await (await page.request.get(base + '/3d-printing-cost-calculator/')).text();
  for (const word of ['FAQPage', 'WebApplication', 'BreadcrumbList', 'Transparent Calculation Formulas']) assert.ok(html.includes(word));
  assert.ok(!/content="noindex/.test(html));
  assert.ok((await (await page.request.get(base + '/sitemap.xml')).text()).includes('https://threemelo.com/3d-printing-cost-calculator/'));
  const links = [...new Set(await page.locator('.pc-page a[href^="/"]').evaluateAll(a => a.map(v => v.getAttribute('href'))))];
  for (const url of links) {
    const status = (await page.request.get(base + url)).status();
    report.links.push({ url, status });
    assert.equal(status, 200);
  }
  report.checks.push('10 viewports zero overflow, dark/light axe WCAG 2.2 AA zero violations, SEO/canonical/schema/links verified');

  // Cross-tool transfer from STL Volume Calculator
  await page.goto(base + '/stl-volume-calculator/');
  await page.getByRole('button', { name: 'Try sample cube' }).click();
  await page.getByRole('link', { name: 'Estimate your 3D printing cost' }).click();
  await expect(page.locator('.pc-transfer')).toContainText('Estimated solid weight');
  await button('Apply reviewed estimate').click();
  await expect(page.locator('#pc-mat-grams-0')).toHaveValue('1.24');
  report.checks.push('STL Volume Calculator cross-tool transfer works');

  // Unavailable & corrupted localStorage fallbacks
  const blocked = await context.newPage();
  await blocked.addInitScript(() => {
    Storage.prototype.getItem = function () { throw Error('Blocked'); };
    Storage.prototype.setItem = function () { throw Error('Blocked'); };
  });
  await blocked.goto(base + '/3d-printing-cost-calculator/');
  await expect(blocked.getByTestId('production-total')).toHaveText('$2.61');
  await blocked.getByRole('button', { name: 'Business Pricing', exact: true }).click();
  await blocked.locator('summary').filter({ hasText: 'Save, load & back up calculations' }).click();
  await blocked.getByRole('button', { name: 'Save calculation', exact: true }).click();
  await expect(blocked.locator('.pc-notice')).toContainText('storage is unavailable');
  await blocked.close();

  const corrupted = await context.newPage();
  await corrupted.addInitScript(() => localStorage.setItem('threemelo-print-cost-v1', '{broken'));
  await corrupted.goto(base + '/3d-printing-cost-calculator/');
  await expect(corrupted.getByTestId('production-total')).toHaveText('$2.61');
  await expect(corrupted.locator('.pc-notice')).toContainText('could not be read');
  await corrupted.close();
  report.checks.push('Unavailable and corrupted localStorage fallbacks');

  assert.equal(report.errors.length, 0, 'pageerrors: ' + report.errors.join('; '));
  assert.equal(report.consoleErrors.length, 0, 'consoleErrors: ' + report.consoleErrors.join('; '));
  assert.equal(report.external.length, 0, 'external requests: ' + report.external.join('; '));
} catch (e) {
  report.failure = e.stack;
  await page.screenshot({ path: dir + '/failure.png', fullPage: true }).catch(() => {});
  throw e;
} finally {
  await browser.close();
  fs.writeFileSync(dir + '/browser.json', JSON.stringify(report, null, 2));
}
console.log(JSON.stringify(report.checks, null, 2));
