import lighthouse from 'lighthouse';
import { launch } from 'chrome-launcher';
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';

const phase = process.env.COST_PHASE || 'after';
const dir = '.audit/runs/print-cost';
const base = process.env.COST_URL || 'http://127.0.0.1:4210';
fs.mkdirSync(dir, { recursive: true });
const chromePath = process.env.CHROME_PATH || chromium.executablePath();
const runs = [];

for (const mode of ['mobile', 'desktop']) {
  for (let run = 1; run <= 3; run++) {
    const chrome = await launch({ chromePath, chromeFlags: ['--headless=new', '--no-sandbox'] });
    try {
      const { lhr, report } = await lighthouse(base + '/3d-printing-cost-calculator/', {
        port: chrome.port,
        output: 'json',
        logLevel: 'error',
        onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
        ...(mode === 'desktop'
          ? { formFactor: 'desktop', screenEmulation: { mobile: false, width: 1440, height: 900, deviceScaleFactor: 1, disabled: false }, throttlingMethod: 'provided' }
          : {}),
      });
      fs.writeFileSync(`${dir}/${phase}-${mode}-${run}.json`, report);
      const r = {
        mode,
        run,
        scores: Object.fromEntries(Object.entries(lhr.categories).map(([k, v]) => [k, Math.round(v.score * 100)])),
        ...Object.fromEntries(['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift'].map(k => [k, lhr.audits[k].numericValue])),
      };
      runs.push(r);
      console.log(JSON.stringify(r));
    } finally {
      await chrome.kill();
    }
  }
}
const html = fs.readFileSync('out/3d-printing-cost-calculator/index.html', 'utf8');
const scripts = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m => m[1]);
fs.writeFileSync(
  `${dir}/${phase}-performance.json`,
  JSON.stringify({
    methodology: 'Three fresh Lighthouse runs per device on local production static export. Mobile simulated throttling; desktop provided. Lab data only (not field CWV).',
    runs,
    htmlBytes: Buffer.byteLength(html),
    scripts: scripts.map(src => ({ src, gzip: gzipSync(fs.readFileSync('out' + src)).length })),
  }, null, 2),
);
process.exit(0);
