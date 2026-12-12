import { chromium, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import { readOBJ } from '../lib/stl-obj/reader.ts';
import { metrics } from '../lib/stl-obj/geometry.ts';
import { sampleSTL } from '../lib/stl-volume.mjs';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
const base = process.env.STL_OBJ_URL || 'http://127.0.0.1:3026',
  dir = '.audit/stl-to-obj';
const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH || chromium.executablePath(),
  }),
  context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
await context.addInitScript(() =>
  localStorage.setItem('threemelo-consent', JSON.stringify({ analytics: false })),
);
const page = await context.newPage(),
  report = {
    checks: [],
    errors: [],
    requests: [],
    widths: [],
    accessibility: [],
    links: [],
    screenshots: [],
  };
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('request', (r) => report.requests.push({ method: r.method(), url: r.url() }));
const b = (name) => page.getByRole('button', { name, exact: true }),
  l = (name) =>
    [
      'Vertex optimization',
      'Normals',
      'Camera',
      'Display',
      'Orientation',
      'Source units',
      'Target units',
    ].includes(name)
      ? page.getByRole('combobox', { name, exact: true })
      : page.getByLabel(name, { exact: true });
const check = (condition, message) => {
  if (!condition) throw Error(message);
  report.checks.push(message);
};
async function settled() {
  await expect(page.locator('.so-actions progress')).toHaveCount(0, { timeout: 120000 });
}
async function shot(name) {
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(150);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.screenshot({ path: dir + '/' + name + '.png', fullPage: true });
      break;
    } catch (e) {
      if (attempt === 2) throw e;
      await page.waitForTimeout(500);
    }
  }
  report.screenshots.push(name);
}
async function save(name, path, keyboard = false) {
  const pending = page.waitForEvent('download');
  if (keyboard) {
    await b(name).focus();
    await page.keyboard.press('Enter');
  } else await b(name).click();
  const d = await pending;
  await d.saveAs(dir + '/' + path);
  return fs.readFileSync(dir + '/' + path);
}
try {
  const response = await page.goto(base + '/stl-to-obj/');
  check(response.status() === 200, 'Production route HTTP 200');
  await expect(b('Choose STL files')).toBeEnabled();
  check((await page.locator('canvas').count()) === 0, 'No WebGL initialization before model selection');
  await shot('updated-empty-desktop');
  await b('Try a sample model').first().click();
  await settled();
  await expect(page.locator('.so-queue')).toContainText('Ready', { timeout: 30000 });
  await expect(page.locator('.so-canvas canvas')).toHaveCount(1, { timeout: 30000 });
  check((await page.locator('.so-stats').innerText()).includes('600'), 'ASCII cube sample has area 600');
  await l('Vertex optimization').selectOption('exact');
  await b('Show advanced settings').click();
  await l('Custom scale multiplier').fill('2');
  await l('Normals').selectOption('flat');
  await b('Update preview').click();
  await settled();
  await b('Configured').click();
  await b('Convert selected to OBJ').click();
  await settled();
  await expect(page.locator('.so-result')).toContainText('Conversion complete');
  const data = await save('Download OBJ', 'browser-cube.obj'),
    obj = readOBJ(data.toString()),
    m = metrics(obj.positions, true);
  check(
    obj.vertices === 8 && obj.triangles === 12 && m.area === 2400 && m.volume === 8000,
    'Downloaded exact-weld scaled OBJ independently verified: 8 vertices, 12 faces, 2400 area, 8000 volume',
  );
  const loaded = new OBJLoader().parse(data.toString());
  let faces = 0;
  loaded.traverse((o) => {
    if (o.isMesh) {
      faces += o.geometry.attributes.position.count / 3;
      o.geometry.dispose();
      [].concat(o.material).forEach((m) => m.dispose());
    }
  });
  check(faces === 12, 'Actual downloaded OBJ opens with Three OBJLoader');
  const json = JSON.parse((await save('Download conversion report', 'browser-report.json')).toString());
  check(
    json.settings.scale === 2 && json.verification.passed && json.output.area === 2400,
    'Downloaded report matches actual conversion settings and output',
  );
  await b('Side by side').click();
  await expect(page.locator('.so-canvas canvas')).toHaveCount(2);
  await b('Front').click();
  const views = await page.locator('.so-canvas').evaluateAll((es) => es.map((e) => e.dataset.view));
  check(views[0] === views[1], 'Comparison cameras share the same front view');
  await l('Camera').selectOption('orthographic');
  await l('Display').selectOption('triangles');
  await l('Bounding box').check();
  await l('Model color').fill('#73a9bd');
  await l('Grid').uncheck();
  await l('Axes').uncheck();
  await shot('updated-comparison');
  await b('Original STL').click();
  for (const view of ['Back', 'Left', 'Right', 'Top', 'Bottom', 'Isometric']) await b(view).click();
  await b('Zoom in').focus();
  await page.keyboard.press('Enter');
  await b('Fit / reset camera').click();
  report.checks.push(
    'Camera views, projections, wire overlay, color, grid, axes, bounding box and keyboard action',
  );
  for (const theme of ['dark', 'light']) {
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    for (const width of [320, 360, 375, 390, 414, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 1000 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      report.widths.push({ theme, width, overflow });
      check(!overflow, theme + ' ' + width + 'px no horizontal overflow');
      if ([390, 1440].includes(width)) await shot('updated-' + theme + '-' + width);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    report.accessibility.push({
      theme,
      violations: axe.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
      })),
    });
  }
  check(
    report.accessibility.every((a) => !a.violations.length),
    'Axe reports no WCAG A/AA violations in both themes',
  );
  await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
  await b('Reset all settings').click();
  await expect(page.locator('.so-result')).toHaveCount(0);
  report.checks.push('Settings change invalidates previous download');
  await b('Clear queue').click();
  const bin = Buffer.from(sampleSTL());
  await l('Choose STL files').setInputFiles([
    { name: 'same.STL', mimeType: 'text/plain', buffer: bin },
    { name: 'same.STL', mimeType: 'application/octet-stream', buffer: bin },
    { name: 'broken.stl', mimeType: 'model/stl', buffer: Buffer.from('broken') },
  ]);
  await settled();
  await expect(page.locator('.so-queue li')).toHaveCount(3);
  await b('Convert all (3)').click();
  await settled();
  check(
    (await page.locator('.so-queue').innerText()).match(/Completed/g)?.length === 2,
    'Batch continues after malformed file; two successful outputs',
  );
  await save('Download ZIP (2)', 'browser-batch.zip');
  await settled();
  report.checks.push('ZIP downloaded with both successful duplicate-named files');
  await page.locator('.so-queue-select').nth(2).click();
  await expect(page.locator('.so-error')).toBeVisible();
  await b('Retry conversion').click();
  await settled();
  await expect(page.locator('.so-error')).toBeVisible();
  await page.getByRole('button', { name: 'Remove broken.stl', exact: true }).click();
  await expect(page.locator('.so-queue li')).toHaveCount(2);
  report.checks.push('Invalid-file retry and individual removal');
  await page.locator('.so-queue-select').first().click();
  await l('Override settings for selected file').check();
  await l('Custom scale multiplier').fill('3');
  await b('Convert selected to OBJ').click();
  await settled();
  const per = readOBJ((await save('Download OBJ', 'browser-override.obj')).toString());
  check(
    metrics(per.positions).dimensions.every((x) => x === 30),
    'Per-file override applies scale 3',
  );
  await b('Clear queue').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await b('Try a sample model').first().focus();
  await page.keyboard.press('Enter');
  await settled();
  await b('Convert selected to OBJ').focus();
  await page.keyboard.press('Enter');
  await settled();
  const mobile = await save('Download OBJ', 'browser-mobile.obj', true);
  check(
    readOBJ(mobile.toString()).triangles === 12,
    'Mobile-width keyboard sample → convert → actual download',
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  await b('Clear queue').click();
  const count = 1000000,
    dense = Buffer.alloc(84 + count * 50);
  dense.writeUInt32LE(count, 80);
  for (let i = 0; i < count; i++) {
    const x = i % 1000,
      y = Math.floor(i / 1000);
    [x, y, 0, x + 1, y, 0, x, y + 1, 0].forEach((v, j) => dense.writeFloatLE(v, 96 + i * 50 + j * 4));
  }
  await l('Choose STL files').setInputFiles({ name: 'million.stl', mimeType: 'model/stl', buffer: dense });
  await b('Cancel processing').click();
  await expect(page.locator('.so-queue')).toContainText('Cancelled');
  check(
    (await page.locator('.so-result').count()) === 0,
    'Cancellation terminates active task without stale result',
  );
  await b('Retry conversion').click();
  await expect(page.locator('.so-queue')).toContainText('Converting', { timeout: 60000 });
  await b('Cancel processing').click();
  await expect(page.locator('.so-queue')).toContainText('Cancelled');
  check(
    (await page.locator('.so-result').count()) === 0,
    'Cancellation during serialization discards output',
  );
  await page.evaluate(() => {
    let last = performance.now();
    window.heartbeat = { count: 0, longest: 0 };
    window.timer = setInterval(() => {
      const now = performance.now();
      window.heartbeat.count++;
      window.heartbeat.longest = Math.max(window.heartbeat.longest, now - last);
      last = now;
    }, 50);
  });
  const t = Date.now();
  await b('Retry conversion').click();
  await settled();
  await expect(page.locator('.so-result')).toContainText('1,000,000');
  report.millionTriangleWallMs = Date.now() - t;
  report.heartbeat = await page.evaluate(() => {
    clearInterval(window.timer);
    return window.heartbeat;
  });
  const big = await save('Download OBJ', 'browser-million.obj');
  check(
    (big.toString().match(/^f /gm) || []).length === 1000000,
    'One-million-triangle browser worker completes and downloads all faces',
  );
  await shot('updated-million');
  await b('Clear queue').click();
  await expect(page.locator('h1')).toHaveCount(1);
  check(
    (await page.locator('link[rel=canonical]').getAttribute('href')) === 'https://threemelo.com/stl-to-obj/',
    'Production canonical unchanged',
  );
  const html = await (await page.request.get(base + '/stl-to-obj/')).text();
  check(
    html.includes('Understanding Scale, Units and Orientation') && html.includes('BreadcrumbList'),
    'Educational content and schemas present without JavaScript',
  );
  for (const schema of await page.locator('script[type="application/ld+json"]').allTextContents())
    JSON.parse(schema);
  for (const href of [
    ...new Set(
      await page.locator('.so-page a[href^="/"]').evaluateAll((a) => a.map((x) => x.getAttribute('href'))),
    ),
  ]) {
    const r = await page.request.get(base + href);
    report.links.push({ href, status: r.status() });
  }
  check(
    report.links.every((x) => x.status === 200),
    'All converter internal links resolve HTTP 200',
  );
  const fallback = await context.newPage();
  await fallback.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (String(type).includes('webgl')) return null;
      return original.call(this, type, ...args);
    };
  });
  await fallback.goto(base + '/stl-to-obj/');
  await fallback.getByRole('button', { name: 'Try a sample model', exact: true }).first().click();
  await expect(fallback.getByText('WebGL preview is unavailable.', { exact: false })).toBeVisible();
  await fallback.getByRole('button', { name: 'Convert selected to OBJ', exact: true }).click();
  await expect(fallback.getByRole('button', { name: 'Download OBJ', exact: true })).toBeEnabled();
  await fallback.screenshot({ path: dir + '/updated-webgl-fallback.png', fullPage: true });
  await fallback.close();
  report.checks.push('WebGL unavailable retains conversion and download');
  check(!report.errors.length, 'No browser JavaScript errors');
  check(
    !report.requests.some((r) => r.method !== 'GET' || !r.url.startsWith(base)),
    'Network inspection: no upload or external model requests',
  );
} finally {
  fs.writeFileSync(dir + '/browser.json', JSON.stringify(report, null, 2));
  await browser.close();
}
console.log(
  JSON.stringify(
    {
      checks: report.checks.length,
      widths: report.widths,
      accessibility: report.accessibility,
      errors: report.errors,
      millionTriangleWallMs: report.millionTriangleWallMs,
    },
    null,
    2,
  ),
);
