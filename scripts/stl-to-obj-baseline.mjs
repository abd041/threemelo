import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { sampleSTL } from '../lib/stl-volume.mjs';
const dir = '.audit/stl-to-obj';
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || chromium.executablePath(),
});
const page = await browser.newPage({ acceptDownloads: true });
const report = { screenshots: [], requests: [], errors: [] };
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('request', (r) => report.requests.push({ url: r.url(), method: r.method() }));
try {
  await page.goto('http://127.0.0.1:3026/stl-to-obj/');
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({ path: `${dir}/baseline-${width}.png`, fullPage: true });
    report.screenshots.push(width);
  }
  report.title = await page.title();
  report.canonical = await page.locator('link[rel=canonical]').getAttribute('href');
  report.links = await page.locator('a[href]').evaluateAll((a) => a.map((x) => x.getAttribute('href')));
  await page.locator('input[type=file]').setInputFiles({
    name: 'cube.stl',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(sampleSTL()),
  });
  await page.getByRole('button', { name: 'Convert STL to OBJ', exact: true }).click();
  const d = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download OBJ', exact: true }).click();
  await (await d).saveAs(dir + '/baseline-cube.obj');
  report.downloadBytes = fs.statSync(dir + '/baseline-cube.obj').size;
  report.jsBytes = (
    await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((r) => r.name.includes('.js'))
        .map((r) => r.transferSize),
    )
  ).reduce((a, b) => a + b, 0);
} finally {
  fs.writeFileSync(dir + '/baseline-browser.json', JSON.stringify(report, null, 2));
  await browser.close();
}
console.log(JSON.stringify(report));
