# STL to OBJ test report

12 December 2026 · Local production export served on 127.0.0.1:3026

## Results

| Check | Verified result |
|---|---|
| [Full Node suite](.audit/stl-to-obj/all-tests.log) | 1,317 passed, 0 failed, 0 skipped, 0 cancelled. Original suite had 1,250. Added 67 cases. |
| [Production export](.audit/stl-to-obj/build.log) | Exit 0. Route 12.9 kB and first-load JS 120 kB. Baseline 4.69 kB and 112 kB. |
| [Strict TypeScript](.audit/stl-to-obj/typecheck.log) and [ESLint](.audit/stl-to-obj/lint.log) | Both exit 0. Four TypeScript configs checked after the build. |
| [Chromium](.audit/stl-to-obj/browser.json) | 44 recorded checks passed. No page errors, no horizontal overflow in 20 width/theme combinations, no detected axe violations in the two tested themes. |
| [Lifecycle and browser coverage](.audit/stl-to-obj/edge-browser.json) | 28 checks passed, including 26 Chromium checks and verified cube downloads in Firefox and WebKit. |
| [Integration](.audit/stl-to-obj/integration.json) | 8 checks passed including homepage navigation, mixed drop, Tab/Enter only, viewer reopening, GLB export, volume, JavaScript-disabled content and network checks. |
| [STL Viewer](.audit/stl-to-obj/regressions/.audit/stl/browser.json) and [OBJ to STL](.audit/stl-to-obj/regressions/.audit/obj/browser.json) | Existing scripts completed with 49 checks and 6 grouped journeys respectively. Zero recorded page errors. |
| [SEO](.audit/stl-to-obj/seo.json) | 36 URLs and 158 rendering assets. No errors, redirects flagged by the audit, canonical mismatches or orphans. |
| Git | Diff whitespace check passed. No staged implementation changes. |

These counts describe different levels of testing and are not summed. PowerShell records npm's existing unknown timeout configuration warning as stderr. Exit codes and test totals determine each result. The existing sitewide CSS end-alignment warning and Next ESLint plugin advisory remain. The converter’s own CSS warning was fixed. The full Chromium and keyboard journeys ran again on the rebuilt export. Lifecycle and related viewer runs preceded that final CSS alignment normalization.

## Numerical checks and failures sought

| Fixture | Triangles | Unique coordinates | X × Y × Z | Surface area | Qualified volume |
|---|---:|---:|---|---:|---:|
| Closed reference cube | 12 | 8 | 10 × 10 × 10 | 600 | 1,000 |
| Scaled cube with exact reuse | 12 | 8 | 20 × 20 × 20 | 2,400 | 8,000 |

For edge length s, six faces give 6s² and the solid occupies s³. Default export retains 36 independent triangle corners. The [actual 545-byte scaled download](.audit/stl-to-obj/browser-cube.obj) had eight stored vertices and 12 faces. Reopening with the independent reader and calculating metrics from those triangles gave the scaled row. Three.js OBJLoader also returned 12 triangles. The [local JSON report](.audit/stl-to-obj/browser-report.json) recorded zero displacement and zero area difference against the configured geometry. Input diagnostics use a separate section. Expanded corner count and OBJ vertex declarations are distinct.

[Studio cases](tests/stl-obj-studio.test.mjs) cover binary solid headers, count and truncation errors, misleading MIME handling through browser checks, ASCII whitespace and multiple solids, underflow and nonfinite values, signed and extreme coordinates, source normal fallback, indexed normals, precision and tolerance collapse, units, placement, handedness, presets, six samples, sanitized paths, archive collisions and reader rejection of invalid references. Open, duplicate and disconnected surfaces do not receive an unqualified volume. The tests do not prove validity of every possible CAD export.

The [actual partial-batch ZIP](.audit/stl-to-obj/browser-batch.zip) contained same.obj and same-2.obj. An independent Python check validated both CRCs, every face index, eight distinct positions and 12 triangles per member. The malformed third file remained recoverable. Changing settings removed stale output. An override produced 30-unit dimensions. Mixed binary and ASCII drag/drop produced two completed rows. An independently loaded GLB sample yielded a 2,304-triangle STL. The volume calculator returned 1,000.

## Large files and post-upload timing

| Measurement | Original | Updated |
|---|---:|---:|
| Node engine time, same 1,000,000-triangle binary grid | 2.563 s | 11.011 s |
| Peak process RSS, Node | 795.89 MiB | 848.69 MiB |
| OBJ bytes | 60,234,945 | 60,235,014 |
| Independent output verification in engine | Absent | Passed with maximum error 0 |

[Original benchmark](.audit/stl-to-obj/benchmark-old.json) · [Updated benchmark](.audit/stl-to-obj/benchmark-new.json). One local sample per engine. Verification and measurement increase CPU and memory costs. The final [download check](.audit/stl-to-obj/independent-download-check.json) validated all 3,000,000 coordinate triples and 1,000,000 ordered face records in the downloaded OBJ against the generated 50,000,084-byte grid. Expected area 500,000 matched. No coordinate or index errors were found.

Chromium processing from retry through verified result took 11.220 s on the final run and 9.096 s on an earlier run. A 50 ms main-thread interval fired 221 times with a longest observed gap of 166.6 ms during the final run. These are wall-clock observations, separate from the initial load and field INP. Cancellation worked both during initial processing and during the Converting stage. A whitespace-padded single-facet ASCII input at exactly 52,428,800 bytes completed in 768 ms including fixture setup. That measures the byte ceiling separately from dense geometry.

A WebGL fallback, context restoration, fullscreen, synthetic touch and keyboard orbit/zoom, tiny, large, flat, thin, and off-origin models passed. In the short repeated-workflow test all 12 workers were released. Measured JS heap grew from 8,330,277 to 9,432,429 bytes after 12 cycles, about 1.05 MiB. This sample cannot exclude long-session leaks or GPU pressure.

## Layout, accessibility and privacy

Dark and light at 320, 360, 375, 390, 414, 768, 1024, 1280, 1440 and 1920 CSS pixels had no horizontal document overflow. The 390 px sample-to-download path reopened 12 triangles. A separate navigation used only Tab and Enter from fresh page load, reaching sample, convert and download in 16, 12 and 4 tabs respectively. Automated axe rules covered WCAG A/AA tags in the populated desktop workspace in both themes. Physical phones, shipping Safari, human keyboard testing, screen readers and actual user studies remain unverified.

The main Chromium page recorded 38 local GET requests and no off-origin or upload requests with analytics denied. A separate session rejected non-essential cookies via the real banner and checked that private test filenames did not appear in URLs. Existing analytics tests and source review cover allowlisted event properties. No live consent-granted analytics delivery was tested. Conversion uses no persistent model store.

## Initial page performance

| Profile | Performance runs | Median | LCP ms | CLS | TBT ms | Accessibility / Best Practices / SEO |
|---|---|---:|---:|---:|---:|---|
| Original mobile | 83, 81, 85 | 83 | 4056 | 0.008539 | 235 | 100 / 100 / 100 |
| Final mobile | 94, 96, 99 | 96 | 1461 | 0.016257 | 206 | 100 / 100 / 100 |
| Original desktop | 100, 100, 100 | 100 | 523 | 0.001525 | 0 | 100 / 100 / 100 |
| Final desktop | 100, 100, 100 | 100 | 562 | 0.000888 | 0 | 100 / 100 / 100 |

[Baseline runs](.audit/stl-to-obj/baseline-lighthouse-summary.json) · [Final runs](.audit/stl-to-obj/final-lighthouse-summary.json). Each metric is a separate median from three fresh profiles. Mobile used Lighthouse simulation, desktop used provided throttling at 1440 × 900. Both used Chromium build 1223 and the same local static HTTP server and consent behavior. No field INP data was available.

First-load JS rose 8 kB. Lighthouse mobile transfer rose from 565,323 to 677,524 bytes on the local server. Median mobile performance, LCP and CLS met their thresholds. TBT missed the target by about 6 ms. One run also scored below 95. The [middle mobile trace](.audit/stl-to-obj/final-lighthouse-mobile-2.json) attributes long tasks to the document and shared framework scripts. The viewer, sample geometry and workers are deferred. No WebGL canvas existed on initial visit. Sitewide consent and analytics were left intact. Further shared hydration work warrants a separate cross-site profile, especially before changing the consent path.

## Reproducing the checks

Run from the ThreeMelo root with the existing Node toolchain. Create .audit/stl-to-obj if missing. Use installed Playwright browser builds. CHROME_PATH can select the original Chromium 1223 executable for comparable Lighthouse measurements. Keep the other jobs idle while measuring Lighthouse.

```powershell
npm.cmd run test
npm.cmd run build
npm.cmd run typecheck
npm.cmd run lint
python -m http.server 3026 --bind 127.0.0.1 --directory out
```

In a second terminal run these commands sequentially. The integration journey reopens the main suite's downloaded cube. The dedicated baseline script targets the old form only. The sitewide Python audit normally writes the repository's SEO report. This run redirected its output filename to the separate audit directory without changing any checks.

```powershell
node scripts/stl-to-obj-browser.mjs
python .audit/stl-to-obj/check-downloads.py
node scripts/stl-to-obj-edge-browser.mjs
node scripts/stl-to-obj-integration.mjs
node scripts/stl-to-obj-regressions.mjs
node --max-old-space-size=4096 scripts/stl-to-obj-benchmark.mjs new
node scripts/stl-to-obj-lighthouse.mjs repeat
```

[UI captures and implementation details](STL-TO-OBJ-IMPLEMENTATION-REPORT.md) · [Final verdict](STL-TO-OBJ-FINAL-AUDIT.md)
