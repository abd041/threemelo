import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
import { launch } from 'chrome-launcher';
import fs from 'node:fs';
const phase = process.argv[2] || 'baseline',
  summary = [];
for (const mode of ['mobile', 'desktop'])
  for (let run = 1; run <= 3; run++) {
    const chrome = await launch({
      chromePath: process.env.CHROME_PATH || chromium.executablePath(),
      chromeFlags: ['--headless', '--no-sandbox'],
    });
    try {
      const result = await lighthouse('http://127.0.0.1:3026/stl-to-obj/', {
        port: chrome.port,
        output: 'json',
        logLevel: 'error',
        onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
        ...(mode === 'desktop'
          ? {
              formFactor: 'desktop',
              screenEmulation: {
                mobile: false,
                width: 1440,
                height: 900,
                deviceScaleFactor: 1,
                disabled: false,
              },
              throttlingMethod: 'provided',
            }
          : {}),
      });
      const r = result.lhr;
      fs.writeFileSync(`.audit/stl-to-obj/${phase}-lighthouse-${mode}-${run}.json`, result.report);
      const entry = {
        mode,
        run,
        scores: Object.fromEntries(Object.entries(r.categories).map(([k, v]) => [k, v.score * 100])),
        lcpMs: r.audits['largest-contentful-paint'].numericValue,
        cls: r.audits['cumulative-layout-shift'].numericValue,
        tbtMs: r.audits['total-blocking-time'].numericValue,
        transferBytes: r.audits['total-byte-weight'].numericValue,
      };
      summary.push(entry);
      console.log(JSON.stringify(entry));
    } finally {
      await chrome.kill();
    }
  }
fs.writeFileSync(`.audit/stl-to-obj/${phase}-lighthouse-summary.json`, JSON.stringify(summary, null, 2));
process.exit(0);
