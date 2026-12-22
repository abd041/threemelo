import {chromium} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import {tools} from '../lib/catalog.mjs';

const OUT = path.resolve('out');
const RUN_DIR = path.resolve('.audit/runs');
fs.mkdirSync(RUN_DIR, {recursive: true});

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.bin': 'application/octet-stream',
};

async function startServerIfNeeded() {
  if (process.env.AUDIT_URL) return {origin: process.env.AUDIT_URL, close: async () => {}};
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

const launchOptions = {
  headless: true,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
};
if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;

const srv = await startServerIfNeeded();
const browser = await chromium.launch(launchOptions);
const context = await browser.newContext({viewport: {width: 1440, height: 1000}});
await context.addInitScript(() => localStorage.setItem('threemelo-consent', JSON.stringify({analytics: false})));
const page = await context.newPage();
const report = {pages: [], interactions: [], responsive: [], consoleErrors: []};
page.on('pageerror', e => report.consoleErrors.push({url: page.url(), message: e.message}));
const origin = srv.origin;

try {
  await page.goto(origin);
  await page.waitForTimeout(800);
  await page.locator('#tool-search').fill('book mockup');
  assert.equal(await page.locator('.directory-card').count(), 1);
  await page.getByRole('button', {name: 'Clear filters', exact: true}).click();
  assert.equal(await page.locator('.directory-card').count(), 30);
  report.interactions.push('Search and clear filters: pass');

  await page.locator('.format-filter select').selectOption('STL');
  assert.ok(await page.locator('.directory-card').count() < 30);
  await page.getByRole('button', {name: 'Clear filters', exact: true}).click();
  report.interactions.push('Format filtering: pass');

  await page.getByRole('button', {name: 'Save STL Viewer to favorites', exact: true}).click();
  assert.ok((await page.locator('.personal-tools').innerText()).includes('STL Viewer'));
  await page.reload();
  await page.getByRole('button', {name: 'Remove STL Viewer from favorites', exact: true}).waitFor();
  report.interactions.push('Favorite persistence: pass');

  await page.keyboard.press('Control+k');
  await page.locator('#global-search').fill('printing cost');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForURL('**/3d-printing-cost-calculator/');
  await page.waitForFunction(() => localStorage.getItem('tm-recent')?.includes('3d-printing-cost-calculator'));
  await page.goto(origin);
  await page.locator('.personal-tools').waitFor();
  assert.match(await page.locator('.personal-tools').innerText(), /3D Printing Cost Calculator/);
  report.interactions.push('Command palette keyboard navigation and recent tools: pass');

  await page.getByRole('button', {name: 'Search Ctrl K or Command K', exact: true}).click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('dialog[open]').count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Search Ctrl K or Command K');
  report.interactions.push('Escape and search focus restoration: pass');

  await page.getByRole('button', {name: 'Tools', exact: true}).click();
  assert.equal(await page.locator('.mega-grid section').count(), 6);
  await page.getByRole('button', {name: 'Search tools', exact: true}).click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('dialog[open]').count(), 0);
  assert.match(await page.evaluate(() => document.activeElement?.textContent || ''), /Tools/);
  report.interactions.push('Six-category menu to search focus restoration: pass');

  for (const theme of ['dark', 'light']) {
    await page.evaluate(t => { document.documentElement.dataset.theme = t; localStorage.setItem('tm-theme', t); }, theme);
    await page.waitForTimeout(250);
    const axe = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    report.pages.push({route: '/', theme, violations: axe.violations.map(v => ({id: v.id, impact: v.impact, nodes: v.nodes.map(n => ({target: n.target, summary: n.failureSummary}))}))});
  }
  for (const width of [320, 375, 390, 414, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({width, height: 900});
    report.responsive.push({route: '/', width, overflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)});
  }
  for (const t of tools) {
    await page.setViewportSize({width: 1440, height: 1000});
    const response = await page.goto(origin + t.canonicalPath);
    await page.waitForTimeout(450);
    const result = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    const item = {route: t.canonicalPath, status: response.status(), h1: await page.locator('h1').count(), violations: result.violations.map(v => ({id: v.id, impact: v.impact, nodes: v.nodes.map(n => ({target: n.target, summary: n.failureSummary}))}))};
    report.pages.push(item);
    for (const width of [320, 375, 390, 414, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({width, height: 900});
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      report.responsive.push({route: t.canonicalPath, width, overflow});
    }
    console.log(t.slug, item.violations.map(v => v.id).join(',') || 'axe pass');
  }
  await page.goto(origin);
  await page.setViewportSize({width: 1440, height: 1000});
  await page.screenshot({path: path.join(RUN_DIR, 'homepage-light.png')});
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await page.waitForTimeout(250);
  await page.screenshot({path: path.join(RUN_DIR, 'homepage-dark.png')});
  await page.setViewportSize({width: 390, height: 844});
  await page.screenshot({path: path.join(RUN_DIR, 'homepage-mobile.png')});
} finally {
  fs.writeFileSync(path.join(RUN_DIR, 'browser-audit-results.json'), JSON.stringify(report, null, 2));
  await browser.close();
  await srv.close();
}

const totalViolations = report.pages.reduce((a, p) => a + p.violations.length, 0);
const overflows = report.responsive.filter(x => x.overflow);
console.log(JSON.stringify({
  pages: report.pages.length,
  violations: totalViolations,
  overflows,
  consoleErrors: report.consoleErrors,
  interactions: report.interactions,
}, null, 2));
if (totalViolations > 0 || overflows.length > 0 || report.consoleErrors.length > 0) process.exit(1);
