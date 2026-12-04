import lighthouse from 'lighthouse';
import {launch} from 'chrome-launcher';
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
const base = process.env.BOOK_URL || 'http://127.0.0.1:4196', summary = [];
for (const mode of ['mobile', 'desktop']) {
  const chrome = await launch({chromePath: process.env.CHROME_PATH || 'C:/Users/HP/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe', chromeFlags: ['--headless', '--no-sandbox']});
  try {
    const result = await lighthouse(base + '/book-cover-mockup-generator/', {port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'], ...(mode === 'desktop' ? {formFactor: 'desktop', screenEmulation: {mobile: false, width: 1440, height: 900, deviceScaleFactor: 1, disabled: false}, throttlingMethod: 'provided'} : {})});
    fs.writeFileSync(`.audit/book/baseline-${mode}.json`, result.report); const r = result.lhr;
    summary.push({mode, measurement: mode === 'mobile' ? 'Lighthouse simulated mobile, local gzip server' : 'Desktop unthrottled, local gzip server', cpuBenchmarkIndex: r.environment.benchmarkIndex, scores: Object.fromEntries(Object.entries(r.categories).map(([k, v]) => [k, v.score * 100])), lcpMs: r.audits['largest-contentful-paint'].numericValue, cls: r.audits['cumulative-layout-shift'].numericValue, tbtMs: r.audits['total-blocking-time'].numericValue, failures: Object.entries(r.audits).filter(([, a]) => a.score !== null && a.score < 1).map(([id, a]) => ({id, value: a.displayValue}))}); console.log(JSON.stringify(summary.at(-1)));
  } finally { await chrome.kill(); }
}
const html = fs.readFileSync('out/book-cover-mockup-generator/index.html', 'utf8'), scripts = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m => m[1]);
fs.writeFileSync('.audit/book/baseline-bundle.json', JSON.stringify({scripts: scripts.map(src => ({src, bytes: fs.statSync('out' + src).size, gzip: gzipSync(fs.readFileSync('out' + src)).length})), htmlBytes: Buffer.byteLength(html)}, null, 2));
fs.writeFileSync('.audit/book/baseline-performance.json', JSON.stringify(summary, null, 2));
process.exit(0);

