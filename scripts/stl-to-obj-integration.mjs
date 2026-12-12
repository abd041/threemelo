import fs from 'node:fs';
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { sampleSTL } from '../lib/stl-volume.mjs';

const base = process.env.STL_OBJ_URL || 'http://127.0.0.1:3026';
const dir = '.audit/stl-to-obj';
fs.mkdirSync(dir, { recursive: true });
const report = { checks: [], errors: [], requests: [] };
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || chromium.executablePath(),
});
const page = await browser.newPage({ acceptDownloads: true });
page.on('pageerror', (error) => report.errors.push(error.message));
page.on('request', (r) => report.requests.push({ url: r.url(), method: r.method() }));
const button = (name) => page.getByRole('button', { name, exact: true });
async function open(path) {
  const response = await page.goto(base + path);
  assert.equal(response.status(), 200);
  assert.equal(response.url(), base + path);
}
try {
  await open('/');
  await button('Reject non-essential').click();
  await expect(page.locator('a[href="/stl-to-obj/"]').first()).toBeAttached();
  await open('/tools/');
  await page.locator('main a[href="/stl-to-obj/"]:visible').first().click();
  await expect(page).toHaveURL(base + '/stl-to-obj/');
  report.checks.push('Homepage discovery and converter hub navigation');
  await expect(button('Choose STL files')).toBeEnabled();
  const dataTransfer = await page.evaluateHandle(
    (bytes) => {
      const dt = new DataTransfer();
      const stl =
        'solid a\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1e0 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid a\n';
      dt.items.add(new File([stl], 'private-text.stl', { type: 'application/octet-stream' }));
      dt.items.add(new File([new Uint8Array(bytes)], 'private-bin.STL', { type: 'text/plain' }));
      return dt;
    },
    Array.from(new Uint8Array(sampleSTL())),
  );
  const drop = page.locator('.so-drop');
  await drop.dispatchEvent('dragover', { dataTransfer });
  await expect(drop).toHaveClass(/so-drag/);
  await drop.dispatchEvent('drop', { dataTransfer });
  await dataTransfer.dispose();
  await expect(page.locator('.so-queue li').filter({ hasText: 'Ready' })).toHaveCount(2);
  await button('Convert all (2)').click();
  await expect(page.locator('.so-queue li').filter({ hasText: 'Completed' })).toHaveCount(2);
  await expect(page.locator('.so-result')).toContainText('Geometry verified');
  report.checks.push('Mixed ASCII and binary drop, drag feedback and two conversions');
  await open('/stl-to-obj/');
  await expect(button('Choose STL files')).toBeEnabled();
  async function tabTo(name) {
    for (let i = 1; i <= 120; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate((label) => {
        const el = document.activeElement;
        return el?.tagName === 'BUTTON' && el.textContent.trim() === label;
      }, name)) return i;
    }
    throw Error('Keyboard navigation did not reach ' + name);
  }
  report.tabCounts = [await tabTo('Try a sample model')];
  await page.keyboard.press('Enter');
  await expect(page.locator('.so-queue')).toContainText('Ready');
  report.tabCounts.push(await tabTo('Convert selected to OBJ'));
  await page.keyboard.press('Enter');
  await expect(button('Download OBJ')).toBeEnabled();
  report.tabCounts.push(await tabTo('Download OBJ'));
  const download = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  const obj = fs.readFileSync(await (await download).path(), 'utf8');
  assert.equal(obj.match(/^f /gm)?.length, 12);
  report.checks.push('Tab and Enter only from fresh navigation through sample, conversion and download');
  await open('/obj-viewer/');
  await expect(button('Choose OBJ file')).toBeEnabled({ timeout: 20000 });
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles(dir + '/browser-cube.obj');
  await expect(page.getByText('Model loaded locally.', { exact: false })).toBeVisible();
  report.checks.push('Downloaded cube reopened in ThreeMelo OBJ Viewer');
  await open('/glb-to-stl/');
  await button('Sample').click();
  const pending = page.waitForEvent('download');
  await button('Download STL').click();
  const file = await pending;
  const bytes = fs.readFileSync(await file.path());
  const mesh = new STLLoader().parse(Uint8Array.from(bytes).buffer);
  report.glbTriangles = mesh.getAttribute('position').count / 3;
  assert.ok(report.glbTriangles > 0);
  mesh.dispose();
  report.checks.push('GLB sample exported and reopened via Three.js STLLoader');
  await open('/stl-volume-calculator/');
  await button('Try sample cube').click();
  await expect(page.locator('.cost-results')).toContainText(/1,?000/);
  report.checks.push('Volume calculator sample cube');
  const raw = await browser.newPage({ javaScriptEnabled: false });
  await raw.goto(base + '/stl-to-obj/');
  report.metadata = await raw.evaluate(() => ({
    title: document.title,
    h1: Array.from(document.querySelectorAll('h1'), (el) => el.textContent),
    canonical: document.querySelector('link[rel=canonical]').href,
    tags: Object.fromEntries(
      Array.from(document.querySelectorAll('meta'), (el) => [
        el.name || el.getAttribute('property'),
        el.content,
      ]),
    ),
    schemas: Array.from(document.querySelectorAll('script[type="application/ld+json"]'), (el) =>
      JSON.parse(el.textContent),
    ).flatMap((v) => v['@graph'] || v),
    faqs: document.querySelectorAll('.so-content details').length,
    nofollow: document.querySelectorAll('.so-page a[rel~=nofollow]').length,
    links: Array.from(document.querySelectorAll('.so-page a[href^="/"]'), (el) => el.getAttribute('href')),
  }));
  const data = report.metadata;
  assert.equal(data.h1.length, 1);
  assert.equal(data.faqs, 18);
  assert.equal(data.nofollow, 0);
  assert.equal(data.canonical, 'https://threemelo.com/stl-to-obj/');
  for (const type of ['WebApplication', 'BreadcrumbList'])
    assert.equal(data.schemas.filter((x) => x['@type'] === type).length, 1);
  for (const href of new Set(data.links))
    assert.equal((await raw.request.get(base + href, { maxRedirects: 0 })).status(), 200);
  assert.ok((await (await raw.request.get(base + '/sitemap.xml')).text()).includes(data.canonical));
  report.checks.push('No-JS SSR guide, FAQ, schema, canonical, sitemap and direct links');
  assert.deepEqual(report.errors, []);
  assert.ok(
    report.requests.every(
      (r) =>
        r.method === 'GET' &&
        r.url.startsWith(base + '/') &&
        !/private-text|private-bin|browser-cube/i.test(r.url),
    ),
  );
  report.checks.push('No external requests or test filenames in URLs with nonessential cookies rejected');
  console.log(report.checks);
} finally {
  fs.writeFileSync(dir + '/integration.json', JSON.stringify(report, null, 2));
  await browser.close();
}
