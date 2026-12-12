# ThreeMelo STL to OBJ final audit

12 December 2026 · Local production export · **CONDITIONAL PASS · 9.0/10**

## Executive summary

The existing converter now takes local STL files through inspection, configuration, conversion, verification and download. An independent reader checks the actual exported OBJ and supplies its preview. Batches can retain successful files through failures, with retry, cancellation, collision-safe ZIPs and per-file reports. No mandatory release blocker was reproduced in the tested environments.

The conditional verdict reflects a 206 ms mobile median blocking time against a 200 ms target, higher CPU and memory costs for verified dense files, and missing physical-device and human assistive technology coverage. This is an engineering assessment of the local implementation. There was no commit, push or deployment.

## Decisions and scope

The Next.js static route retains the original canonical and server-rendered guide. A strict TypeScript studio and isolated sequential workers use Float64 geometry, transferable display arrays and local Blobs. The existing STL viewer handles interactive projections, camera controls, fullscreen, keyboard, touch and synchronized comparison. Shared OBJ edge diagnostics, ZIP writer, consent-controlled download analytics, site design tokens, ToolContext and related cards were reused. The ordinary viewer link lets the user open a saved OBJ without retaining model data between pages.

Six procedural samples, shared and individual options, four presets, preserved, exact or proximity vertices, flat, source or area-weighted smooth normals, units, scale, rotations, placement, precision and naming controls are implemented. Defaults preserve coordinates and ordered triangles. Tolerance or rounding can intentionally collapse features. The result reports displacement, changed corners, degeneracy and orientation differences. A configured preview precedes welding and rounding. The converted preview uses reopened output. No automatic repair, crease-angle splitting, fabricated materials, UV recovery or CAD reconstruction is offered.

No dependency manifest or lockfile changed. Matching Playwright browser binaries were installed in the machine's browser cache. See the [architecture and numerical policy](STL-TO-OBJ-IMPLEMENTATION-REPORT.md) and [baseline review](STL-TO-OBJ-BASELINE-AUDIT.md).

## Independent challenge and results

| Risk checked | Outcome |
|---|---|
| Corrupted geometry or indexing | A 10-unit cube gave 12 triangles, 8 distinct corners, area 600 and volume 1,000. Scaling by two yielded 20-unit dimensions, area 2,400 and volume 8,000. The [download](.audit/stl-to-obj/browser-cube.obj) reopened with the separate reader, Three.js OBJLoader and ThreeMelo OBJ Viewer. |
| Silent geometry change at scale | A [separate Python pass](.audit/stl-to-obj/independent-download-check.json) checked all 3 million vertex triples and 1 million face records in a 60,235,014-byte browser download. Zero unexpected coordinates or indices. Actual area 500,000. |
| Batch corruption or partial failure | Mixed drag/drop worked. Two valid same-name models and one malformed file produced two unique ZIP entries, each with 12 valid triangles and passing CRC. Invalid retry, per-file scale and removal were exercised. |
| Stale tasks and results | Settings invalidated downloads. Cancelling initial work and active conversion left no stale result. Retry succeeded. All 12 tested lifecycle cycles released the worker. |
| Camera or graphics failures | Tiny, large, far-origin, planar and narrow meshes loaded. Synchronized front views, fullscreen, loss and restoration, touch and WebGL fallback passed. Preview coordinates are rebased independently of export. |
| Privacy | The primary session with analytics denied recorded 38 local GETs and no uploads or external requests. A separate rejection journey found no test filenames in requests. Local report files deliberately contain source names. No live consent-granted event capture. |
| SEO and discoverability | Canonical https://threemelo.com/stl-to-obj/ and original title retained. New description, OG and Twitter values describe actual features. Exact counts of one WebApplication, one BreadcrumbList and one Organization with 18 visible FAQs. Volume calculator links back. Eleven distinct outgoing destinations resolved directly. [Site audit](STL-TO-OBJ-SEO-AUDIT.md) found zero broken links, orphans or canonical mismatches across 36 URLs. |
| Build and regressions | Production build, strict type checks and ESLint passed. 1,317 Node tests passed, zero failed or skipped. Existing STL Viewer and reverse converter browser scripts passed. Homepage, navigation, OBJ Viewer, GLB to STL, volume calculator and sitemap checks passed. |

The audit caught preview precision and framing problems, unsafe coordinate underflow, redundant geometry copies and a route CSS compatibility warning. Display rebasing, per-model bounds, numeric validation, a direct default export path and compatible alignment were applied. The affected tests and production build passed. Browser testing initially encountered an inline file-size ceiling and incompatible WebKit runtime. A real disk fixture and matching browser binaries enabled both checks.

[Chromium](.audit/stl-to-obj/browser.json) recorded 44 successful checks, [lifecycle and browser tests](.audit/stl-to-obj/edge-browser.json) recorded 28, and [integration](.audit/stl-to-obj/integration.json) recorded eight. Firefox and WebKit completed actual sample downloads with 12 triangles each. Chromium covered the broader workflow. A fresh-page Tab and Enter journey reached an actual download. Both tested themes had zero detected axe violations. The 20 viewport/theme combinations from 320 to 1920 px showed no horizontal overflow. See the [test report](STL-TO-OBJ-TEST-REPORT.md) for logs, reproduction and unverified areas.

## UI evidence

| State | Desktop | Mobile |
|---|---|---|
| Before | [1440 px](.audit/stl-to-obj/baseline-1440.png) | [390 px](.audit/stl-to-obj/baseline-390.png) |
| Updated dark | [1440 px](.audit/stl-to-obj/updated-dark-1440.png) | [390 px](.audit/stl-to-obj/updated-dark-390.png) |
| Updated light | [1440 px](.audit/stl-to-obj/updated-light-1440.png) | [390 px](.audit/stl-to-obj/updated-light-390.png) |

[Empty studio](.audit/stl-to-obj/updated-empty-desktop.png) · [Comparison](.audit/stl-to-obj/updated-comparison.png) · [Dense model](.audit/stl-to-obj/updated-million.png) · [WebGL fallback](.audit/stl-to-obj/updated-webgl-fallback.png)

## Performance

| Profile | Performance runs | Median | LCP ms | CLS | TBT ms | Accessibility / Best Practices / SEO |
|---|---|---:|---:|---:|---:|---|
| Original mobile | 83, 81, 85 | 83 | 4056 | 0.008539 | 235 | 100 / 100 / 100 |
| Final mobile | 94, 96, 99 | 96 | 1461 | 0.016257 | 206 | 100 / 100 / 100 |
| Original desktop | 100, 100, 100 | 100 | 523 | 0.001525 | 0 | 100 / 100 / 100 |
| Final desktop | 100, 100, 100 | 100 | 562 | 0.000888 | 0 | 100 / 100 / 100 |

[Baseline runs](.audit/stl-to-obj/baseline-lighthouse-summary.json) · [Final runs](.audit/stl-to-obj/final-lighthouse-summary.json). Each metric is a separate median from three fresh profiles. Mobile used Lighthouse simulation, desktop used provided throttling at 1440 × 900. Both used Chromium build 1223 and the same local static HTTP server and consent behavior. No field INP data was available.

[Route JS](.audit/stl-to-obj/build.log) grew from 4.69 to 12.9 kB. First load grew from 112 to 120 kB. The 3D viewer, sample geometry and workers remain deferred. Document and shared framework startup contributed long tasks. The median mobile score reached 96, though a run scored 94. Median desktop LCP increased by about 39 ms and remained under the target. No analytics or consent exemption was applied to the updated measurements.

The Node million-triangle benchmark grew from 2.563 to 11.011 seconds and peak RSS from 795.89 to 848.69 MiB with measurement and independent verification. Browser retry through verified result took 11.220 seconds in the last run. The longest observed 50 ms interval gap was 166.6 ms. An exact 50 MiB padded ASCII boundary fixture also passed. These are local observations. The byte fixture has one facet, and the dense grid tests a separate triangle ceiling.

## Weighted acceptance scorecard

Scores reflect observed capability and evidence quality. Baseline scores also account for missing coverage. They are judgments on a ten-point scale, independent of Lighthouse's hundred-point categories.

| Category | Weight | Original /10 | Updated /10 | Evidence and test result | Remaining limitation |
|---|---:|---:|---:|---|---|
| Core functionality | 15% | 5.5 | 9.5 | Single file → sample, drop, convert, cancel, retry and batch. Chromium passed, Firefox and WebKit reopened a cube. | Cross-engine coverage is narrower than Chromium. |
| Conversion accuracy | 15% | 6 | 9.5 | Six original tests → strict parser, ordered corner checks, exact cube and scaled cube fixtures, independent OBJLoader. | Very large dynamic ranges can exceed floating-point precision. |
| Advanced features | 10% | 2 | 9 | Scale and exact reuse → presets, normals, units, axis, positioning, precision, comparison, ZIP and reports. | No crease-angle split. Some features stop at 100,000 triangles. |
| UI design | 10% | 5 | 8.5 | Single form → themed studio with real previews and readable results. Screenshot review and 20 width/theme checks. | Visual quality is a judgment. No external design study. |
| User experience | 10% | 5 | 9 | Samples, progress, per-row errors, retry and Tab-only journey passed. | Viewer handoff requires a saved file. No user panel. |
| Mobile responsiveness | 5% | 6 | 8.5 | Baseline 390 px capture → 320–1920 px matrix, mobile workflow and synthetic touch checks. | Physical phones and tablet memory ceilings unverified. |
| Technical SEO | 5% | 9 | 9.5 | Original canonical retained. Static title, sitemap, schema and indexability passed the 36-URL audit. | Live hosting and indexing unverified. |
| On-page SEO | 5% | 6 | 9 | Four FAQs → 18 server-rendered answers with technical examples and constraints. | No ranking or search-intent experiment. |
| Internal linking | 5% | 7 | 9 | Viewer and converter links expanded with volume and print context. Eleven destinations resolved directly. | No live crawl or click-through evidence. |
| Performance | 10% | 7 | 8 | Mobile performance median 83 → 96. Desktop stayed 100. Main thread remained active during the stress run. | Mobile TBT 206 ms, larger bundle, slower verified export and increased peak RSS. |
| Accessibility | 5% | 8 | 9 | Lighthouse 100 retained. Axe had zero detected violations in two themes. Tab/Enter download passed. | Human screen-reader and switch-device passes outstanding. |
| Privacy and reliability | 5% | 7 | 9 | Local worker retained. No model requests observed. Twelve cleanup cycles, cancel/retry, ZIP and fallback passed. | Short heap sample, no long-session GPU or low-memory guarantee. |
| **Weighted overall** | **100%** | **5.775** | **9** | Sum of score × weight divided by 100 | Engineering assessment |

## Remaining limits and manual verification

- No mandatory functional release failure was observed. The unresolved mobile timing target and cross-device evidence gaps prevent an unconditional recommendation. Reprofile shared hydration on a production-like host with the same consent behavior.
- Test a real Android phone and iPhone, including Safari, with an ordinary upload, touch gestures, fullscreen where available, backgrounding, cancellation and saving OBJ/ZIP files. Measure actual low-memory behavior. Playwright WebKit is a separate environment.
- Repeat the Tab-only journey with a human tester. Use NVDA or VoiceOver for queue announcements, errors, result summaries and high-zoom navigation. Automated scans cannot certify WCAG compliance.
- Import the scaled cube and a sharply creased real-world model in the intended DCC application. Confirm units, axes, normals and exact dimensions. Try deliberate tolerance collapse and review the warnings. Self-intersections and cavity validity remain outside the volume check.
- Keep the 50 MiB and million-triangle ceilings. Sampling limits display to 50,000 triangles. Detailed topology is on demand above 10,000 through 100,000. Smooth normals, tolerance welding and dual rendering also stop at 100,000. Large batches retain completed Blobs. Jobs have a two-minute timeout. Avoid making device-independent capacity promises.
- After any separately authorized release, confirm live response headers, canonical, sitemap and social image, inspect consent-enabled network payloads using a synthetic fixture, and monitor field INP.

## Complete changed project files

- app/stl-to-obj/page.jsx
- app/stl-to-obj/studio.css
- app/stl-volume-calculator/page.jsx
- components/STLConverter.jsx
- components/stl/engine.js
- components/stl-obj/Boundary.tsx
- components/stl-obj/Content.tsx
- components/stl-obj/Preview.tsx
- components/stl-obj/Studio.tsx
- components/stl-obj/worker.ts
- lib/obj/geometry.ts
- lib/stl-to-obj.mjs
- lib/stl-obj/geometry.ts
- lib/stl-obj/parser.ts
- lib/stl-obj/protocol.ts
- lib/stl-obj/reader.ts
- lib/stl-obj/samples.ts
- lib/stl-obj/settings.ts
- scripts/stl-to-obj-baseline.mjs
- scripts/stl-to-obj-benchmark.mjs
- scripts/stl-to-obj-browser.mjs
- scripts/stl-to-obj-edge-browser.mjs
- scripts/stl-to-obj-integration.mjs
- scripts/stl-to-obj-lighthouse.mjs
- scripts/stl-to-obj-regressions.mjs
- tests/analytics.test.mjs
- tests/deployment.test.mjs
- tests/stl-obj-studio.test.mjs
- STL-TO-OBJ-BASELINE-AUDIT.md
- STL-TO-OBJ-IMPLEMENTATION-REPORT.md
- STL-TO-OBJ-TEST-REPORT.md
- STL-TO-OBJ-SEO-AUDIT.md
- STL-TO-OBJ-FINAL-AUDIT.md

The [local artifact inventory](.audit/stl-to-obj/inventory.txt) enumerates generated QA evidence separately. It includes untracked screenshots, benchmark fixtures, logs, reports and browser downloads. No generated model belongs in the production export.
