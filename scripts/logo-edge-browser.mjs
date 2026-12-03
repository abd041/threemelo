import {chromium, expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {defaults, serialize} from '../lib/logo/config.ts';
import {templates} from '../lib/logo/presets.ts';
const base = process.env.LOGO_URL || 'http://127.0.0.1:4195', report = {checks: [], errors: []};
const browser = await chromium.launch({headless: true, executablePath: process.env.CHROME_PATH || 'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe'});
try {
  const context = await browser.newContext({viewport: {width: 1440, height: 1000}, reducedMotion: 'reduce'});
  await context.addInitScript(() => {
    localStorage.setItem('threemelo-consent', '{"analytics":false}');
    window.__gpuAudit = {buffers: 0, textures: 0, draws: 0};
    for (const type of ['WebGL2RenderingContext']) {
      const p = window[type]?.prototype; if (!p) continue;
      for (const [name, key, delta] of [['createBuffer', 'buffers', 1], ['deleteBuffer', 'buffers', -1], ['createTexture', 'textures', 1], ['deleteTexture', 'textures', -1], ['drawArrays', 'draws', 1], ['drawElements', 'draws', 1]]) {
        const original = p[name]; p[name] = function(...args) { const result = original.apply(this, args); if (delta > 0 || args[0]) window.__gpuAudit[key] += delta; return result; };
      }
    }
  });
  const page = await context.newPage(), button = name => page.getByRole('button', {name, exact: true}), label = name => page.getByLabel(name, {exact: true});
  page.on('pageerror', e => report.errors.push(e.message));
  await page.goto(base + '/3d-logo-generator/'); await expect(button('Export logo')).toBeEnabled({timeout: 60000});
  const settle = async () => { await page.waitForTimeout(700); await expect(button('Export logo')).toBeEnabled({timeout: 30000}); };
  await page.waitForTimeout(1600); const a = await page.evaluate(() => window.__gpuAudit.draws); await page.waitForTimeout(500); const b = await page.evaluate(() => window.__gpuAudit.draws); assert.equal(a, b, 'Idle renderer kept drawing'); report.checks.push('Rendering stops while idle and reduced-motion preference does not autoplay');
  const initial = await page.evaluate(() => ({...window.__gpuAudit}));
  for (let round = 0; round < 2; round++) for (const t of templates) { await button(t.name).click(); await settle(); }
  await button('Diamond').click(); await settle(); const final = await page.evaluate(() => ({...window.__gpuAudit})); report.gpuResources = {initial, final}; assert.ok(final.buffers <= initial.buffers + 6, 'Geometry buffers grow after replacement'); assert.ok(final.textures <= initial.textures + 2, 'Textures grow after replacement'); report.checks.push('All 13 templates render twice; live WebGL buffer/texture counts return to bounded baseline');
  await label('Input mode').selectOption('svg');
  for (const [name, data] of [['empty.svg', '<svg/>'], ['oversize.svg', '<svg>' + ' '.repeat(500001) + '</svg>'], ['references.svg', '<svg xmlns="http://www.w3.org/2000/svg"><path fill="url(https://example.com/private)"/></svg>']]) { await label('Choose artwork').setInputFiles({name, mimeType: 'image/svg+xml', buffer: Buffer.from(data)}); await page.waitForTimeout(150); assert.ok((await page.locator('.lg-center>.lg-status').textContent()).length > 10); }
  await label('Input mode').selectOption('image'); await label('Choose artwork').setInputFiles({name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image')}); await expect(page.locator('.lg-center>.lg-status')).toContainText('header');
  const png = Buffer.alloc(24); png.writeUInt32BE(0x89504e47); png.write('IHDR', 12); png.writeUInt32BE(50000, 16); png.writeUInt32BE(50000, 20); await label('Choose artwork').setInputFiles({name: 'huge.png', mimeType: 'image/png', buffer: png}); await expect(page.locator('.lg-center>.lg-status')).toContainText('megapixels'); report.checks.push('Empty, oversized and externally referencing SVG; corrupt and oversized image headers rejected');
  await button('New').click(); await button('Start new project').click(); await page.waitForTimeout(700); await expect(page.locator('.lg-error')).toContainText('brand name'); await label('Brand name').fill('Recovery'); await settle();
  await label('Brand name').fill('A'); await label('Brand name').fill('B'); await label('Brand name').fill('C'); await settle(); await expect(label('Brand name')).toHaveValue('C'); report.checks.push('New-project empty state and rapid text edit recovery');
  await button('Project').click(); await label('Import project JSON').setInputFiles({name: 'hostile.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({kind: 'threemelo-logo', version: 1, config: {...defaults, shapeColors: {'0': '<script>'}}}))}); await expect(page.locator('.lg-dialog [role=status]')).toContainText('shape colors');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('Storage unavailable', 'QuotaExceededError'); }; }); await button('Save locally').click(); await expect(page.locator('.lg-dialog [role=status]')).toContainText('Storage unavailable'); await button('Close dialog').click(); report.checks.push('Hostile project values rejected and unavailable storage produces a visible message');
  await button('Export logo').click(); await label('Export format').selectOption('png'); const maxSize = Number(await label('Image width (px)').getAttribute('max')); await label('Lock aspect ratio').uncheck(); await label('Image width (px)').fill(String(maxSize)); await label('Image height (px)').fill(String(maxSize)); const highDownload = page.waitForEvent('download', {timeout: 60000}); await button('Download PNG').click(); await (await highDownload).saveAs('.audit/logo/high-resolution.png'); const bytes = fs.readFileSync('.audit/logo/high-resolution.png'); assert.equal(bytes.readUInt32BE(16), maxSize); assert.equal(bytes.readUInt32BE(20), maxSize); report.highResolution = {width: maxSize, height: maxSize, bytes: bytes.length}; report.checks.push('Maximum advertised image resolution exports at exact pixel dimensions');
  await context.close();
  const noGL = await browser.newContext(); await noGL.addInitScript(() => { localStorage.setItem('threemelo-consent', '{"analytics":false}'); const original = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function(type, ...args) { if (String(type).includes('webgl')) return null; return original.call(this, type, ...args); }; }); const fallback = await noGL.newPage(); await fallback.goto(base + '/3d-logo-generator/'); await expect(fallback.locator('.lg-error')).toContainText('WebGL is unavailable', {timeout: 30000}); await expect(fallback.locator('.lg-content')).toBeVisible(); await noGL.close(); report.checks.push('WebGL-unavailable state keeps explanations and educational content accessible');
  assert.equal(report.errors.length, 0);
} finally { fs.writeFileSync('.audit/logo/edge-browser.json', JSON.stringify(report, null, 2)); await browser.close(); }
console.log(JSON.stringify(report, null, 2));
