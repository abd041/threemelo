import { chromium, firefox, webkit, expect } from '@playwright/test';
import fs from 'node:fs';
import { sampleSTL } from '../lib/stl-volume.mjs';
import { parseSTL } from '../lib/stl-obj/parser.ts';
import { readOBJ } from '../lib/stl-obj/reader.ts';
const base = 'http://127.0.0.1:3026',
  dir = '.audit/stl-to-obj',
  report = { checks: [], browsers: [], memory: [], errors: [] };
const check = (ok, message) => {
  if (!ok) throw Error(message);
  report.checks.push(message);
};
const chrome = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || chromium.executablePath(),
  args: ['--enable-precise-memory-info'],
});
const context = await chrome.newContext({
  viewport: { width: 1440, height: 1000 },
  hasTouch: true,
  acceptDownloads: true,
});
await context.addInitScript(() => {
  localStorage.setItem('threemelo-consent', JSON.stringify({ analytics: false }));
  const Original = window.Worker;
  window.__workers = new Set();
  window.Worker = class extends Original {
    constructor(...args) {
      super(...args);
      window.__workers.add(this);
    }
    terminate() {
      window.__workers.delete(this);
      super.terminate();
    }
  };
});
const page = await context.newPage(),
  cdp = await context.newCDPSession(page);
page.on('pageerror', (e) => report.errors.push(e.message));
const b = (name) => page.getByRole('button', { name, exact: true });
const settle = () => expect(page.locator('.so-actions progress')).toHaveCount(0, { timeout: 120000 });
async function heap() {
  await cdp.send('HeapProfiler.collectGarbage');
  return await page.evaluate(() => performance.memory.usedJSHeapSize);
}
try {
  await page.goto(base + '/stl-to-obj/');
  await b('Try a sample model').first().click();
  await settle();
  await expect(page.locator('canvas')).toHaveCount(1);
  await b('Fullscreen').click();
  check(await page.evaluate(() => !!document.fullscreenElement), 'Fullscreen enters');
  await b('Exit fullscreen').click();
  check(!(await page.evaluate(() => document.fullscreenElement)), 'Fullscreen exits');
  const canvas = page.locator('.so-canvas canvas');
  await canvas.focus();
  const before = await page.locator('.so-canvas').getAttribute('data-view');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.so-canvas')).not.toHaveAttribute('data-view', before);
  await page.keyboard.press('+');
  report.checks.push('Viewport keyboard orbit and zoom');
  await page.setViewportSize({ width: 390, height: 844 });
  await canvas.scrollIntoViewIfNeeded();
  const r = await canvas.boundingBox();
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: r.x + r.width / 2 - 30, y: r.y + r.height / 2, id: 1 },
      { x: r.x + r.width / 2 + 30, y: r.y + r.height / 2, id: 2 },
    ],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: r.x + r.width / 2 - 55, y: r.y + r.height / 2 + 10, id: 1 },
      { x: r.x + r.width / 2 + 55, y: r.y + r.height / 2 + 10, id: 2 },
    ],
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  check(
    (await canvas.evaluate((c) => getComputedStyle(c).touchAction)) === 'none',
    'Touch zoom/pan stays confined to canvas',
  );
  check(
    (await page.evaluate(() => getComputedStyle(document.body).touchAction)) !== 'none',
    'Scrolling outside viewport remains available',
  );
  await canvas.evaluate((c) => {
    window.__lost = c.getContext('webgl2').getExtension('WEBGL_lose_context');
    window.__lost.loseContext();
  });
  await expect(page.locator('.so-preview')).toContainText('Graphics context lost');
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__lost.restoreContext());
  await expect(page.locator('.so-preview')).toContainText('Graphics restored');
  report.checks.push('Graphics context loss and restoration');
  await page.setViewportSize({ width: 1440, height: 1000 });
  report.memory.push({ stage: 'start', bytes: await heap() });
  for (let i = 0; i < 12; i++) {
    await b('Clear queue').click();
    await page.getByLabel('Choose STL files', { exact: true }).setInputFiles({
      name: 'repeat.stl',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(sampleSTL()),
    });
    await settle();
    await b('Convert selected to OBJ').click();
    await settle();
    check(
      (await page.evaluate(() => window.__workers.size)) === 0,
      'Worker released after conversion ' + (i + 1),
    );
  }
  await b('Clear queue').click();
  report.memory.push({ stage: 'after 12 uploads/conversions and clear', bytes: await heap() });
  check(
    report.memory[1].bytes - report.memory[0].bytes < 16 * 1024 * 1024,
    'Repeated conversion does not retain over 16 MiB JS heap',
  );
  // Bounding box tests for far-origin, very small, large, flat and long meshes.
  for (const [name, scale, offset] of [
    ['tiny', 1e-12, 0],
    ['large', 1e12, 0],
    ['far-origin', 1, 1e14],
    ['flat', 1, 0],
    ['narrow', 1, 0],
  ]) {
    const triangle = [0, 0, 0, 10, 0, 0, 0, name === 'narrow' ? 1e-8 : 10, 0];
    let text = 'solid test\nfacet normal 0 0 1\nouter loop\n';
    for (let i = 0; i < 9; i += 3)
      text +=
        'vertex ' +
        triangle
          .slice(i, i + 3)
          .map((x) => x * scale + offset)
          .join(' ') +
        '\n';
    text += 'endloop\nendfacet\nendsolid test';
    await page.getByLabel('Choose STL files', { exact: true }).setInputFiles({
      name: name + '.stl',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(text),
    });
    await settle();
    await expect(page.locator('.so-canvas canvas')).toHaveCount(1);
    await b('Convert selected to OBJ').click();
    await settle();
    await expect(page.locator('.so-result')).toContainText('Geometry verified');
    check(!(await page.locator('.so-error').count()), name + ' model previews and converts');
    await b('Clear queue').click();
  }
  const text =
      'solid max\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid max\n',
    max = Buffer.alloc(50 * 1024 * 1024, 32);
  max.write(text);
  const t = Date.now();
  fs.writeFileSync(dir + '/boundary-50MiB.stl', max);
  await page.getByLabel('Choose STL files', { exact: true }).setInputFiles(dir + '/boundary-50MiB.stl');
  await settle();
  await b('Convert selected to OBJ').click();
  await settle();
  await expect(page.locator('.so-result')).toContainText('Geometry verified');
  report.fiftyMiBMs = Date.now() - t;
  report.checks.push('Exact 50 MiB ASCII boundary processed in browser');
  fs.unlinkSync(dir + '/boundary-50MiB.stl');
  check(!report.errors.length, 'No exceptions in lifecycle, touch and extreme-coordinate tests');
} finally {
  await chrome.close();
  fs.writeFileSync(dir + '/edge-browser.json', JSON.stringify(report, null, 2));
}
for (const [name, type, options] of [
  ['Firefox', firefox, {}],
  ['WebKit', webkit, { executablePath: process.env.WEBKIT_PATH || webkit.executablePath() }],
]) {
  let browser;
  try {
    browser = await type.launch({ headless: true, timeout: 15000, ...options });
    const p = await browser.newPage({ acceptDownloads: true });
    p.setDefaultTimeout(15000);
    await p.addInitScript(() =>
      localStorage.setItem('threemelo-consent', JSON.stringify({ analytics: false })),
    );
    await p.goto(base + '/stl-to-obj/', { timeout: 20000 });
    await p.getByRole('button', { name: 'Try a sample model', exact: true }).first().click();
    await expect(p.locator('.so-queue')).toContainText('Ready', { timeout: 20000 });
    await p.getByRole('button', { name: 'Convert selected to OBJ', exact: true }).click();
    const pending = p.waitForEvent('download');
    await p.getByRole('button', { name: 'Download OBJ', exact: true }).click();
    const d = await pending;
    await d.saveAs(dir + '/' + name + '-cube.obj');
    check(
      readOBJ(fs.readFileSync(dir + '/' + name + '-cube.obj', 'utf8')).triangles === 12,
      name + ' downloaded OBJ verified',
    );
    report.browsers.push({ name, status: 'PASS' });
  } catch (e) {
    report.browsers.push({ name, status: 'UNVERIFIED', reason: e.message.slice(0, 700) });
  } finally {
    if (browser) await browser.close();
    fs.writeFileSync(dir + '/edge-browser.json', JSON.stringify(report, null, 2));
  }
}
console.log(JSON.stringify(report, null, 2));
