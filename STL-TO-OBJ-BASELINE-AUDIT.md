# ThreeMelo STL to OBJ baseline audit

## Scope and evidence

12 December 2026 · Local production export · [Canonical converter](https://threemelo.com/stl-to-obj/)

The original worktree at D:/Abdullah/SAAS/threemelo was clean. The separately selected EverydayTools project was left untouched. Git used a command-scoped safe.directory when needed. This report records measurements made before implementation. The public deployment could not be independently measured. No live performance or indexing result is inferred.

| Baseline check | Result |
|---|---|
| Framework | Next.js 15.5.29 App Router, React 19, static export, trailing slashes, Three.js 0.180 |
| Original test suite | 1,250 passed including six converter tests covering formats, scale, invalid input and exact merging |
| Build | [Passed](.audit/stl-to-obj-baseline-build.log). Route 4.69 kB, first load 112 kB |
| Lint and TypeScript | [ESLint](.audit/stl-to-obj-baseline-lint.log) and [type checks](.audit/stl-to-obj-baseline-types.log) passed when run separately from generation of Next types |
| Chromium smoke | [One local cube download](.audit/stl-to-obj/baseline-browser.json), [514-byte OBJ](.audit/stl-to-obj/baseline-cube.obj), no page exceptions |
| Screenshots | [Desktop 1440 px](.audit/stl-to-obj/baseline-1440.png) · [Mobile 390 px](.audit/stl-to-obj/baseline-390.png) |
| Node engine, one million triangles | [2.563 s, peak process RSS 795.89 MiB, 60,234,945 OBJ bytes](.audit/stl-to-obj/benchmark-old.json). No independent export verification |

[Three fresh browser runs per profile](.audit/stl-to-obj/baseline-lighthouse-summary.json) used simulated mobile and unthrottled 1440 × 900 desktop on the same static server. Scores below use medians for each metric independently.

| Profile | Performance runs | Median | LCP ms | CLS | TBT ms | Accessibility / Best Practices / SEO |
|---|---|---:|---:|---:|---:|---|
| Mobile | 83, 81, 85 | 83 | 4056 | 0.008539 | 235 | 100 / 100 / 100 |
| Desktop | 100, 100, 100 | 100 | 523 | 0.001525 | 0 | 100 / 100 / 100 |

## Architecture review

- The original page in app/stl-to-obj/page.jsx used a compact single-file form in components/STLConverter.jsx, a dedicated stl-converter-worker.js and [a small geometry serializer](.audit/stl-to-obj/baseline-engine.mjs). It accepted binary and ASCII, checked via inspectSTL in lib/mesh-metrics.mjs and read binary floats or regex-matched text. It could apply positive scale and exact vertex reuse. The ceilings were 50 MiB and one million triangles. It kept arrays of vertex and face strings and emitted one-based triangles. Loose text matching and lack of a second reader left limited protection against malformed input or corrupted output.
- Its strengths were direct conversion, local file handling, small initial JavaScript, existing consent-aware download tracking and concise content. It lacked batch, sample selection, preview, output comparison, normals, cancellation, configurable precision, detailed geometry checks and reports. Baseline screenshots and Lighthouse cover two layout profiles. There was no equivalent baseline wide matrix or comprehensive assistive technology test.
- The STL Viewer has a reusable camera and responsive Three.js engine, typed geometry and worker support. Its Float32 and quantized matching choices are useful for rendering but can discard ASCII precision. The OBJ Viewer can reopen local results. OBJ to STL already has exact edge diagnostics and independent reopening tests. GLB to STL has its own scene importer and sample export. The universal viewer, volume calculator, printing-cost tool and shared viewer patterns provide useful next steps. Existing file inputs and drop zones are tied to individual tools, so the batch interface needs its own queue.
- Existing ZIP store code lives in lib/mug/zip.ts. Node tests, strict TypeScript, ESLint, Playwright, axe and Lighthouse are available. Site layout, theme tokens, form styles, ToolContext, RelatedTools, catalog, pageMetadata and sitemap generation can stay shared. The site consent and analytics utilities restrict download events to approved properties.
- The page title was “STL to OBJ Converter – Free Online | ThreeMelo”. The canonical was https://threemelo.com/stl-to-obj/. Its description covered binary/ASCII, privacy and optional exact merging. The original page included WebApplication, shared breadcrumbs, basic instructions and four FAQs. [The browser capture](.audit/stl-to-obj/baseline-browser.json) records anchors including viewers, reverse conversion, the converter hub and support. Existing contextual incoming paths included STL Viewer, OBJ Viewer, 3D Model Viewer and OBJ to STL, along with catalog discovery.

## Product comparison and plan

Public feature descriptions informed the design. [ImageToSTL](https://imagetostl.com/convert/file/stl/to/obj) describes upload, batch conversion and repair attempts. [Bake3D](https://bake3d.ai/tools/stl-to-obj) discusses local merging and smooth normals. [PrintPal](https://printpal.io/convert/stl-to-obj) describes ZIP and up-axis options. [MeshShift](https://meshshift.app/stl-to-obj/) discusses dimensions and scale. [ToAny](https://toany.io/stl-to-obj/) describes browser processing. These were feature references only. No comparative speed, market position or accuracy ranking was measured.

The plan was to retain the simple default and original URL, make geometry-changing operations explicit, verify ordered corners from exported bytes represented as text, reuse the viewer on demand, and keep the queue sequential. Key risks were rounding before export, misleading volume, memory pressure, stale worker responses and interaction delays. Controlled fixtures, real downloads, mixed batches, stress tests, viewport checks and repeat Lighthouse runs were chosen to check those risks. See the [implementation report](STL-TO-OBJ-IMPLEMENTATION-REPORT.md) for the resulting design.
