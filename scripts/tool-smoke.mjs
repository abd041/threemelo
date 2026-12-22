import {chromium} from '@playwright/test';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import {tools} from '../lib/catalog.mjs';

const OUT = path.resolve('out');
const RUN_DIR = path.resolve('.audit/runs');
const DL_DIR = path.join(RUN_DIR, 'tool-smoke');
fs.mkdirSync(DL_DIR, {recursive: true});

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.bin': 'application/octet-stream',
  '.glb': 'model/gltf-binary', '.stl': 'model/stl', '.ttf': 'font/ttf', '.otf': 'font/otf',
};

async function startServerIfNeeded() {
  if (process.env.SMOKE_URL) return {origin: process.env.SMOKE_URL, close: async () => {}};
  const server = http.createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let filePath = path.join(OUT, reqPath);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, 'index.html');
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.writeHead(404, {'Content-Type': 'text/html; charset=utf-8'});
      const nf = path.join(OUT, '404.html');
      res.end(fs.existsSync(nf) ? fs.readFileSync(nf) : '404');
      return;
    }
    res.writeHead(200, {'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream'});
    fs.createReadStream(filePath).pipe(res);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise(resolve => server.close(resolve)),
  };
}

function validateDownloadBytes(name, b) {
  assert.ok(b.length > 20, `${name} unexpectedly empty (${b.length} bytes)`);
  const ext = name.split('.').pop().toLowerCase();
  if (ext === 'png') assert.equal(b.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  if (ext === 'glb') assert.equal(b.toString('ascii', 0, 4), 'glTF');
  if (ext === 'stl') {
    const binary = b.length >= 84 && 84 + b.readUInt32LE(80) * 50 === b.length;
    assert.ok(binary || b.toString().includes('facet normal'));
  }
  if (ext === 'obj') assert.match(b.toString(), /^v /m);
  if (ext === 'json') JSON.parse(b.toString());
  if (ext === 'svg') assert.match(b.toString(), /<svg/);
  if (ext === 'csv') assert.ok(b.toString().includes(','));
  if (ext === 'css') assert.ok(b.toString().includes('transform'));
}

async function waitAndClick(page, locator) {
  await locator.waitFor({state: 'visible', timeout: 15000});
  await page.waitForFunction(el => !el.disabled, await locator.elementHandle(), {timeout: 15000});
  await locator.click();
}

async function clickAndDownload(page, locator, slug) {
  await locator.waitFor({state: 'visible', timeout: 15000});
  await page.waitForFunction(el => !el.disabled, await locator.elementHandle(), {timeout: 15000});
  const [download] = await Promise.all([
    page.waitForEvent('download', {timeout: 20000}),
    locator.click(),
  ]);
  const name = download.suggestedFilename();
  const outPath = path.join(DL_DIR, `${slug}-${name}`);
  await download.saveAs(outPath);
  const bytes = fs.readFileSync(outPath);
  validateDownloadBytes(name, bytes);
  return {name, bytes: bytes.length, valid: true};
}

const launchOptions = {
  headless: true,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
};
if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;

const srv = await startServerIfNeeded();
const origin = srv.origin;
const browser = await chromium.launch(launchOptions);
const context = await browser.newContext({viewport: {width: 1280, height: 900}, acceptDownloads: true});
await context.addInitScript(() => localStorage.setItem('threemelo-consent', JSON.stringify({analytics: false})));
const page = await context.newPage();
page.setDefaultTimeout(15000);
const pageErrors = [];
page.on('pageerror', e => pageErrors.push({url: page.url(), message: e.message}));

const stl = Buffer.from('solid sample\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 10 0 0\nvertex 0 10 0\nendloop\nendfacet\nendsolid sample');
const obj = Buffer.from('v 0 0 0\nv 10 0 0\nv 0 10 0\nf 1 2 3\n');
const report = [];

try {
  for (const t of tools) {
    const item = {slug: t.slug};
    try {
      await page.goto(origin + t.canonicalPath, {waitUntil: 'domcontentloaded'});
      await page.waitForTimeout(350);

      if (t.slug === '3d-floor-plan-generator') {
        await page.getByRole('button', {name: 'Export', exact: true}).click();
        item.export = await clickAndDownload(page, page.getByRole('button', {name: 'Download PNG', exact: true}), t.slug);
      } else if (t.slug === '3d-room-planner') {
        await page.getByRole('button', {name: 'Open 3D view', exact: true}).click();
        await page.locator('.rp-viewport canvas').waitFor({state: 'visible', timeout: 15000});
        await page.getByRole('button', {name: 'Export', exact: true}).click();
        item.export = await clickAndDownload(page, page.getByRole('button', {name: 'Download CSV', exact: true}), t.slug);
      } else if (t.slug === '3d-css-transform-generator') {
        item.export = await clickAndDownload(page, page.getByRole('button', {name: /Download CSS|Download/i}).first(), t.slug);
      } else if (t.slug === 'gcode-viewer') {
        await page.getByRole('button', {name: 'Or explore the calibration cube', exact: true}).click();
        item.export = await clickAndDownload(page, page.getByRole('button', {name: 'Export JSON', exact: true}), t.slug);
      } else if (t.slug === '3d-graphing-calculator') {
        await page.locator('main canvas').first().waitFor({state: 'visible', timeout: 15000});
        await page.locator('summary', {hasText: 'Download & share'}).click();
        item.export = await clickAndDownload(page, page.getByRole('button', {name: 'Download PNG', exact: true}), t.slug);
      } else if (t.slug === '3d-text-generator') {
        await page.locator('main canvas').first().waitFor({state: 'visible', timeout: 15000});
        await waitAndClick(page, page.getByRole('button', {name: 'Export design', exact: true}));
        item.export = await clickAndDownload(page, page.getByRole('button', {name: 'Download PNG', exact: true}), t.slug);
      } else if (t.slug === '3d-logo-generator') {
        await page.locator('main canvas').first().waitFor({state: 'visible', timeout: 15000});
        await waitAndClick(page, page.getByRole('button', {name: 'Export logo', exact: true}));
        item.export = await clickAndDownload(page, page.getByRole('button', {name: 'Download PNG', exact: true}), t.slug);
      } else if (t.slug === 'book-cover-mockup-generator') {
        const start = page.getByRole('button', {name: /Start 3D preview/i}).first();
        if (await start.count()) await start.click();
        await page.locator('main canvas').first().waitFor({state: 'visible', timeout: 15000});
        await waitAndClick(page, page.getByRole('button', {name: 'Export mockup', exact: true}));
        item.export = await clickAndDownload(page, page.getByRole('button', {name: 'Download PNG', exact: true}), t.slug);
      } else if (t.slug === 'box-mockup-generator') {
        await page.getByRole('button', {name: 'Start 3D preview', exact: true}).click();
        await page.locator('main canvas').first().waitFor({state: 'visible', timeout: 15000});
        await waitAndClick(page, page.getByRole('button', {name: 'Export mockup', exact: true}));
        item.export = await clickAndDownload(page, page.getByRole('button', {name: 'Download PNG', exact: true}), t.slug);
      } else if (t.slug === 't-shirt-mockup-generator') {
        await page.locator('main canvas').first().waitFor({state: 'visible', timeout: 15000});
        await waitAndClick(page, page.getByRole('button', {name: 'Export mockup', exact: true}));
        item.export = await clickAndDownload(page, page.getByRole('button', {name: 'Download PNG', exact: true}), t.slug);
      } else if (t.slug === 'mug-mockup-generator') {
        await page.getByRole('button', {name: 'Start 3D preview', exact: true}).click();
        await page.locator('main canvas').first().waitFor({state: 'visible', timeout: 15000});
        item.export = await clickAndDownload(page, page.getByRole('button', {name: 'Download PNG', exact: true}), t.slug);
      } else if (t.slug === '3d-model-viewer') {
        await page.getByRole('button', {name: /Explore a sample/i}).first().click();
        await page.locator('main canvas').first().waitFor({state: 'visible', timeout: 15000});
        item.export = await clickAndDownload(page, page.getByRole('button', {name: /Download PNG/i}).first(), t.slug);
      } else if (t.slug === 'stl-to-obj') {
        await page.locator('input[type=file]').first().setInputFiles({name: 'sample.stl', mimeType: 'application/octet-stream', buffer: stl});
        await page.getByRole('button', {name: 'Convert selected to OBJ', exact: true}).click();
        item.export = await clickAndDownload(page, page.getByRole('button', {name: /Download OBJ/i}).first(), t.slug);
      } else if (t.slug === 'obj-to-stl') {
        await page.locator('input[type=file]').first().setInputFiles({name: 'sample.obj', mimeType: 'application/octet-stream', buffer: obj});
        await page.getByRole('button', {name: 'Convert OBJ to STL', exact: true}).click();
        item.export = await clickAndDownload(page, page.getByRole('button', {name: /Download STL/i}).first(), t.slug);
      } else if (t.slug === 'svg-to-stl') {
        await page.getByRole('button', {name: 'Try the keychain sample', exact: true}).click();
        item.export = await clickAndDownload(page, page.getByRole('button', {name: 'Download STL', exact: true}), t.slug);
      } else {
        const sample = page.getByRole('button', {name: /^(Sample knot|Sample cube|Try sample cube|Try sample panorama|Load sample|Sample)$/}).first();
        if (await sample.count()) await sample.click();
        if (t.slug === 'lithophane-maker') await page.locator('input[type=file]').setInputFiles(path.resolve('public/icon.png'));
        if (t.slug === 'stl-volume-calculator') await page.getByRole('button', {name: 'Download CSV report'}).waitFor();
        const download = page.getByRole('button', {name: /^Download /}).first();
        item.export = await clickAndDownload(page, download, t.slug);
      }

      item.canvas = await page.locator('main canvas').count();
      item.status = 'pass';
    } catch (e) {
      item.status = 'fail';
      item.error = e.message.split('\n')[0];
    }
    report.push(item);
    console.log(t.slug, item.status, item.export?.name || item.error);
  }

  // Valid and malformed STL file validation check on STL Viewer.
  await page.goto(origin + '/stl-viewer/', {waitUntil: 'domcontentloaded'});
  await page.locator('input[type=file]').setInputFiles({name: 'triangle.stl', mimeType: 'application/octet-stream', buffer: stl});
  const exportBtn = page.getByRole('button', {name: 'Export model', exact: true});
  await exportBtn.waitFor({state: 'visible', timeout: 15000});
  await page.waitForFunction(el => !el.disabled, await exportBtn.elementHandle(), {timeout: 15000});
  const validEnabled = await exportBtn.isEnabled();
  await page.locator('input[type=file]').setInputFiles({name: 'broken.stl', mimeType: 'application/octet-stream', buffer: Buffer.from('not a model')});
  await page.waitForTimeout(300);
  const invalidMessage = await page.locator('[role=alert]').allTextContents();
  assert.equal(validEnabled, true);
  assert.ok(invalidMessage.some(m => m.trim().length > 0));
  report.push({slug: 'stl-upload-validation', status: 'pass', validEnabled, invalidMessage});
} finally {
  fs.writeFileSync(path.join(RUN_DIR, 'tool-smoke-results.json'), JSON.stringify({pageErrors, results: report}, null, 2));
  await browser.close();
  await srv.close();
}

const failures = report.filter(r => r.status === 'fail');
console.log(JSON.stringify({total: report.length, passed: report.filter(r => r.status === 'pass').length, failed: failures.length, pageErrors}, null, 2));
if (failures.length > 0 || pageErrors.length > 0) process.exit(1);
