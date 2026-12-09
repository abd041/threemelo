# OBJ to STL upgrade — implementation and release report

Date: 2026-12-08. Scope: the existing `/obj-to-stl/` route in the shared Next.js repository. **Release decision: CONDITIONAL PASS for review; not deployed.** Local correctness, build, browser, accessibility and SEO checks passed. The mobile LCP target was missed; live hosting, external schema validation, Safari/Firefox and physical devices remain unverified.

## A. Executive summary

The converter now provides a local inspection and conversion workspace with a deterministic sample, a lazy Three.js preview, explicit source/target units, custom scaling and filenames, cancellable worker jobs, topology diagnostics and detailed downloadable results. Concave planar polygons are triangulated with winding and area checks. Invalid boundaries, non-planar faces, overflow, float32 collapse and orientation reversal produce blocking errors.

The route, canonical, static Next.js export, existing 50 MiB file ceiling, themes, navigation, analytics consent and ad configuration remain intact. No dependencies, backend, storage service or persistence of user model files were added. Shared STL metrics, normals and viewer infrastructure are reused. The original parser entry point remains available for existing consumers.

The full suite passes **1,250 tests**, including **57 focused converter tests** (50 new). Production browser checks cover the complete single-file journey, ten viewport widths, both themes, keyboard and emulated touch, WebGL fallback, failed preview chunks, worker startup failure, cancellation and stale-job protection. A separate browser stress case retained all 250,000 triangles while the UI heartbeat continued.

## B. Evidence-based before/after assessment

These are engineering-review ratings out of 10, not user-study scores or promises of universal compatibility. Lighthouse results are reported separately.

| Area | Before | After | Evidence and limits |
|---|---:|---:|---|
| UI/UX | 4 | 8 | Basic form became a numbered workspace with preview, sample, settings, diagnostics and result details. The desktop controls remain vertically substantial. |
| Functionality | 5 | 9 | Concave faces, units, preview and cancellation added; 57 geometry tests and independent STL parsing pass. Unsupported free-form/non-planar input is rejected. |
| SEO | 6 | 9 | Canonical retained; crawlable guide, 12 FAQs, application/page/breadcrumb/FAQ schema and social metadata. External rich-result validation is unverified. |
| Internal linking | 7 | 9 | Seven relevant tool cards, contextual links, success actions and category link; existing reciprocal links retained. All 12 distinct local destinations on the page returned 200. |
| Performance | 9 | 8 | Mobile Lighthouse median 99 → 95; desktop remains 100. Initial JS increases about 5 KB and mobile LCP regresses to 2.66 s. Worker/UI responsiveness passes. |
| Accessibility | 8 | 9 | Four light/dark × desktop/mobile axe scans have zero violations; keyboard, canvas exit, native form controls and textual fallback tested. No screen-reader certification. |
| Mobile responsiveness | 5 | 9 | All ten requested widths plus landscape pass overflow checks; emulated touch orbit and two-finger gestures work. No physical-device run. |
| Code quality | 5 | 8 | Typed worker protocol, focused geometry modules, explicit budgets and isolated preview failure handling. Fresh-worker reparsing favors lifecycle simplicity over caching. |

## C. Feature implementation matrix

| Requested capability | Status | Implementation / limitation |
|---|---|---|
| Repository audit before coding | Implemented | See `docs/obj-audit.md`; baseline production build and six Lighthouse runs captured before edits. |
| Next.js/TypeScript, frontend-only architecture | Already existed / strengthened | New engine and client workflow use strict TypeScript; no server file processing. |
| URL, canonical and trailing slash | Already existed / preserved | `/obj-to-stl/`, shared metadata helper and static export retained. |
| Branding, fonts, navigation, light/dark themes | Already existed / reused | Scoped styles consume existing design tokens. |
| Ads, monetization and consent configuration | Already existed / preserved | No placement or vendor configuration changes. |
| Desktop 35/65 controls/preview layout | Implemented | Sticky preview alongside controls; diagnostics/results below. |
| Tablet and mobile ordering | Implemented | Upload → summary → preview → settings → conversion → results/download. |
| Compact hero and initially visible tool | Implemented | Title and brief intro; desktop upload and preview enter the initial viewport. |
| Drag/drop, browse and keyboard picker | Implemented | Native selection button/input, drag-active state and single-file validation. |
| Format, size and content validation | Implemented | `.obj`, nonempty/50 MiB checks, UTF-8 decoding and strict geometry parser. |
| Remove, replace, reset, retry and cancel | Implemented | Worker termination, timers and job IDs prevent stale responses. |
| Accessible errors, progress and empty states | Implemented | Alerts/status messages, measured loop percentages and indeterminate stages. |
| Deterministic Try Sample OBJ | Implemented | Local 20-unit cube uses the actual inspection/export/download path. |
| Source filename, bytes, detected format and parsing state | Implemented | Displayed after selection; no metadata leaves the device. |
| Vertex, polygon and triangle counts / dimensions | Implemented | Original surface dimensions and scaled output dimensions; unused vertices still count as input vertices. |
| Rotate, zoom, pan and touch preview | Implemented | Existing OrbitControls viewer; keyboard orbit/zoom and external view controls. |
| Camera reset, fit and presets | Implemented | Front, top, side and isometric; reset/fit restore framing. |
| Solid/wireframe, grid and axes | Implemented | Wireframe toggle returns to solid; helpers never alter export. |
| Fullscreen and responsive canvas | Implemented | Fullscreen entry/exit and unsupported-browser message; ResizeObserver sizing. |
| WebGL and rendering-chunk fallback | Implemented | Local conversion remains available; tested both failure modes. |
| Accurate preview/export geometry | Implemented | Same validated float32 triangles; preview uniformly recenters/normalizes for display. |
| Large-model preview strategy | Implemented | Preview skipped above 200,000 triangles, clearly disclosed; full export retained. |
| Lazy renderer and GPU disposal | Implemented | Renderer loaded only after inspection; disposes on replacement/removal/unmount. |
| Binary STL and ASCII STL | Already existed / strengthened | Independently parsed outputs, finite coordinates/normals, exact binary structure. |
| Custom scale and reset | Implemented | Positive finite values; no arbitrary old 1e-6–1e6 scale restriction. |
| Unitless, mm, cm, m, inches and feet | Implemented | Both units must be explicit; no automatic source assumption. |
| Single numeric multiplier and output dimensions | Implemented | Unit ratio × custom scale applied once; invalid combinations block export. |
| Custom safe filename and `.stl` extension | Implemented | Reserved names, path/control characters and length sanitized locally. |
| Axis transforms / orientation editing | Deferred | Camera presets inspect orientation without modifying geometry. |
| Common OBJ syntax, negative and slash indices | Implemented | BOM, whitespace, scientific notation, comments, groups/objects and common face forms tested. |
| Concave/convex polygon triangulation | Implemented | Normalized projection, boundary intersection checks, ear clipping and signed-area validation. |
| Collinear/repeated/degenerate faces | Implemented | Redundant boundary references warn; zero-area/ambiguous faces fail. No silent repair. |
| Non-planar/self-intersecting faces | Implemented | Reject with actionable source-repair guidance. |
| Unsupported OBJ features | Implemented | Lines, points, free-form surfaces, unknown statements, line continuations and non-unit weights fail explicitly. |
| Normal recalculation and winding | Implemented | Exported-coordinate cross products; winding conflicts diagnosed, not repaired. |
| Float32 overflow, collapse and reversal | Implemented | Blocking checks, including a regression fixture for a rounding-induced orientation flip. |
| Binary header/count/attributes/size | Implemented | 80-byte header + little-endian count + 50 bytes/triangle; sample is exactly 684 bytes. |
| ASCII grammar and locale independence | Implemented | Standard facet records and numeric `toString`; independently parsed. |
| Model health and geometry statistics | Implemented | Boundary/non-manifold edges, winding conflicts, duplicates, components, thin/zero-area distinctions and sizes. |
| Diagnostic matching method and limitations | Implemented | Exact exported coordinates, zero welding tolerance; no printable/watertight guarantee. |
| Optional repairs / before-after / box overlay | Deferred | No automatic repair, decimation, comparative model or bounding-box overlay. |
| Diagnostics size strategy | Implemented | Extended topology skipped above 100,000 triangles with explicit status. |
| Worker progress, transferables and memory cleanup | Implemented | File reading through output generation in worker; preview arrays transferred; workers terminated after completion. |
| File/geometry/output memory budgets | Implemented | 50 MiB retained; additional limits documented in the audit and visible FAQ. |
| Detailed success panel | Implemented | Source/output names, formats, sizes, triangles, dimensions, scale and duration; warnings in diagnostics directly above. |
| Download and next-step actions | Implemented | Blob download, settings/another-file/reset and viewer/volume/cost links. |
| Stale-result prevention and URL cleanup | Implemented | Settings clear downloads; URL grace period and revocation verified in browser. |
| Direct cross-tool model transfer | Not applicable | No compatible existing ephemeral handoff found; truthful download-and-select instructions. |
| Batch/ZIP/sequential batch processing | Deferred | Single-file reliability prioritized; no partial batch UI or ZIP dependency. |
| SEO title, description, H1 and social metadata | Implemented | Recommended title/description/H1, Open Graph and explicit Twitter card. |
| Static guide and approximately 10–12 FAQs | Implemented | Server-rendered supporting sections and 12 visible native details elements. |
| Keyword research/search forecasts | Not applicable | Natural intent-based copy; no invented traffic, volume or ranking claims. |
| JSON-LD and schema review | Partially implemented | JSON parses, visible FAQ matches and shared schema is reused; no external Schema.org/Google validator run. |
| Sitemap, robots, links, indexing and assets | Implemented locally | Complete export audited over HTTP; live CDN/production HTML inaccessible to web tool. |
| Contextual, success and related-tool links | Implemented | OBJ/STL viewers, reverse/alternate converters, volume and cost tools. |
| Reciprocal links | Already existed | Reviewed OBJ/STL viewers, STL to OBJ, GLB to STL, universal viewer and directory; no redundant edits. |
| Privacy-preserving analytics | Implemented | Existing consent gate and download tracker; fixed event categories; deduped custom completion/download verified. |
| Tests and regression coverage | Implemented | Full suite, strict compilation, lint, build, production E2E, axe, touch/resilience and existing STL-to-OBJ smoke pass. |
| Cross-browser/device testing | Partially implemented | Chromium, installed Chrome/Edge pass; WebKit harness blocked; Firefox and physical devices unavailable. |
| Performance targets and measurements | Partially implemented | Six runs before and after; score medians meet 95/100, mobile LCP misses 2.5 s. No field INP data. |
| Screenshots and engineering documentation | Implemented | Final production screenshots and raw/consolidated audit evidence retained locally. |
| Focused local commits | Implemented | Engine, workspace, analytics, SEO and validation/documentation commits. |
| Preview/production deployment | Deferred | No deployment performed or production authorization inferred. |

## D. Files changed

| File(s) | Purpose |
|---|---|
| `lib/obj/triangulate.ts` | Normalized 3D-to-2D projection, polygon validation, ear clipping and area preservation. |
| `lib/obj/geometry.ts` | OBJ parsing, exact topology, scaled float32 validation and binary/ASCII writer; shared metrics/normals reused. |
| `lib/obj/settings.ts` | Limits, unit factors, filename safety and deterministic sample. |
| `lib/obj/protocol.ts` | Typed worker messages and model result shape. |
| `lib/obj-to-stl.mjs` | Compatibility export to the single typed engine. |
| `components/obj-converter-worker.js` | Legacy one-shot worker entry retained with sanitized failure handling. |
| `components/OBJConverter.jsx` | Existing import boundary delegates to the new workspace. |
| `components/obj/Converter.tsx` | File/settings/job lifecycle, diagnostics, downloads and result UI. |
| `components/obj/worker.ts` | Local reading, parsing, scale/analysis/export, normalized preview and transferable buffers. |
| `components/obj/Preview.tsx`, `PreviewBoundary.tsx` | Lazy shared renderer, controls, theme updates, fullscreen, failure isolation and cleanup. |
| `components/obj/converter.css` | Scoped responsive, light/dark and accessible workspace styles. |
| `components/obj/Content.jsx`, `app/obj-to-stl/page.jsx` | Crawlable guide/FAQs, links, metadata and structured data. |
| `lib/analytics.mjs` | Add only the supported OBJ event names to the existing allowlist. |
| `tests/obj-converter.test.mjs` | Update the old concave-rejection assertion to verify supported conversion. |
| `tests/obj-workspace.test.mjs` | 50 new parser, triangulation, STL, precision, topology, limits, units and privacy tests. |
| `tests/analytics.test.mjs`, `tests/deployment.test.mjs` | Follow moved component/content boundaries without weakening existing assertions. |
| `scripts/obj-browser.mjs`, `obj-edge-browser.mjs`, `obj-resilience.mjs` | Reproducible production E2E, browser/stress, touch and resource/failure checks. |
| `scripts/obj-performance.mjs`, `obj-benchmark.mjs` | Lighthouse and synthetic geometry measurements. |
| `docs/obj-audit.md`, this report, `.audit/obj/` | Decisions, delivery status, logs, measurements and screenshots. Generated STL files and full Lighthouse traces remain local/ignored. |

No unrelated page content, shared viewer implementation, dependency manifest, DNS, advertising or external service configuration changed. The global SEO audit's generated root artifact was restored after saving this run under `.audit/obj/seo.json`.

## E. Test results and gates

| Gate/check | Actual result | Evidence |
|---|---|---|
| Full Node suite | **PASS — 1,250/1,250**, zero failures/skips | `.audit/obj/all-tests.log` |
| Focused converter suite | **PASS — 57/57** | `.audit/obj/unit.log` |
| TypeScript | **PASS**, all four configured projects | `.audit/obj/typecheck.log` |
| ESLint | **PASS**, configured repository scope | `.audit/obj/lint.log` |
| Production build | **PASS**, 41 generated pages | `.audit/obj/build.log`; pre-existing Next ESLint-plugin warning remains |
| Main production E2E | **PASS**, six recorded scenario groups | `.audit/obj/browser.json` and `browser.log` |
| Extended browser/stress | **PASS**, three scenario groups; Chrome/Edge sample/export | `.audit/obj/edge-browser.json` |
| Touch/resources/render failure | **PASS**, three scenario groups | `.audit/obj/resilience.json` |
| Independent output validation | **PASS**, Three.js STLLoader compares binary/ASCII buffers | Unit suite and downloaded sample |
| Accessibility automation | **PASS**, zero violations in four axe scans | Light/dark at 1440 and 390 px; WCAG 2/2.1/2.2 tags |
| Keyboard/touch | **PASS for tested interactions** | Sample activation, canvas keys, Tab exit, fullscreen, touch orbit/two-finger gesture; not a screen-reader audit |
| Responsiveness | **PASS**, 320/360/375/390/414/768/1024/1280/1440/1920 and 844×390 | No horizontal overflow; screenshots and browser JSON |
| Whole-site static SEO | **PASS**, 36 URLs, 157 assets, zero audit errors | `.audit/obj/seo.json` |
| Privacy | **PASS for tested conversion paths** | No external/upload requests with consent denied; allowed event payloads contain no filename; no model persistence added |
| Performance | **PARTIAL** | Score medians pass; mobile LCP 2.66 s exceeds target; one mobile TBT run slightly exceeds 200 ms |
| Live HTTP/CDN/production HTML | **NOT TESTED** | Web tool could not retrieve route, robots or sitemap; nothing deployed |
| External structured-data validator | **NOT TESTED** | Local JSON/visible-content checks do not substitute for Google's or Schema.org's validator |
| Firefox, Safari, physical Android/iPhone | **NOT TESTED** | Firefox absent; two WebKit attempts stalled; viewport/touch emulation only |

The initial full-suite failures were source-scanning tests that did not yet follow the moved content and download component; their scopes were updated, and the shared tracker was preserved. One interim build hit an EBUSY lock while another audit read the export; readers were stopped, the build rerun, and the final HTTP audits repeated against complete output. No transient failure is counted as a pass.

## F. Performance results

Three fresh Lighthouse runs per device before and after, same gzipped local production-export server. Mobile uses simulated Lighthouse throttling; desktop uses provided throttling. Consent starts unset, so the existing banner is present. These are lab results, not real-user Core Web Vitals or INP.

| Median | Before mobile | After mobile | Before desktop | After desktop |
|---|---:|---:|---:|---:|
| Performance score | 99 | 95 | 100 | 100 |
| Accessibility / best practices / SEO | 100 / 100 / 100 | 100 / 100 / 100 | 100 / 100 / 100 | 100 / 100 / 100 |
| LCP | 2.153 s | **2.658 s** | 0.269 s | 0.402 s |
| Total blocking time | 8 ms | 110 ms | 0 ms | 0 ms |
| CLS | 0.002139 | 0.001339 | 0.001671 | 0.001925 |

After mobile performance scores are **97, 95, 93**; TBT is **50, 110, 203.95 ms**. Median reporting does not mean every run meets every threshold. The LCP insight identifies `body > div.tm-cookie > p`, the existing consent banner. The expanded page incurs additional style/layout and hydration work; the sampled trace reports approximately 664 ms style/layout work and the shared React/Next chunks account for most JS evaluation. Site-wide consent behavior was deliberately preserved rather than altered to improve a score. This remains a noncritical performance follow-up, not a claimed improvement.

Next build route size: **4.70 → 9.73 kB**; first-load JS **112 → 117 kB**. Summed modern initial script gzip bytes: **121,050 → 126,142** (+5,092 bytes). Including the fallback polyfill: **160,677 → 165,769**. Uncompressed HTML: **36,223 → 72,836 bytes**, reflecting the static guide and schema. The rendering modules are requested after model inspection, not on the initial empty page. See `performance-summary.json`, `before-performance.json` and `after-performance.json`.

Synthetic Node 24.4.0/Windows x64 stress measurements, final engine, single runs. Fixtures repeat a valid triangle; these exercise volume of data but are not a representative set of production models or a mobile-memory benchmark.

| Triangles | Parse | Prepare/diagnose | Write binary STL | Output |
|---:|---:|---:|---:|---:|
| 12 | 1.43 ms | 1.67 ms | 1.28 ms | 684 bytes |
| 12,000 | 64.46 ms | 64.68 ms | 15.00 ms | 600,084 bytes |
| 250,000 | 755.58 ms | 455.00 ms | 152.91 ms | 12,500,084 bytes |
| 1,000,000 | 5,661.00 ms | 4,545.94 ms | 1,320.01 ms | 50,000,084 bytes |

The process RSS sample after the million-triangle case was ~403 MB; this includes process-wide allocations and prior cases, and is not a peak-memory measurement or a guaranteed device requirement. In the browser, 250,000 triangles inspected in **2.24 s**, with **40 UI timer ticks** during inspection. The **17.89 s** total includes inspection, the second parse/export, interaction and saving the download; it is not pure conversion time. Extended diagnostics and preview were explicitly skipped while all triangles remained in the 12,500,084-byte output.

## G. SEO report

- Title: **OBJ to STL Converter – Free Online | ThreeMelo**
- Description: **Convert OBJ to STL online for free. Preview your 3D model and export binary or ASCII STL files directly in your browser. No uploads required.**
- H1: **Free Online OBJ to STL Converter** — exactly one.
- Canonical: **https://threemelo.com/obj-to-stl/** — exactly one; normalized by the existing metadata helper.
- H2s: workspace sections, geometry diagnostics/results when present; then how-to, OBJ, STL, comparison, printing workflow, common problems, privacy, FAQs, support and related tools. No skipped heading levels in the route content.
- Structured data: route WebApplication, WebPage and FAQPage; shared ToolContext BreadcrumbList and existing layout organization/site schema. No reviews, ratings, fabricated metrics or awards.
- Open Graph and Twitter use the existing `/social/obj-to-stl.png` asset with consistent title/description.
- Contextual links added/reworked: OBJ Viewer, STL Viewer, STL to OBJ, GLB to STL, volume and printing-cost tools. Compact cards also include SVG to STL. Category and universal viewer links retained/added.
- Reciprocal links added: **none needed**; all inspected relevant pages already link appropriately.
- Local built HTTP checks: 200 route, crawlable guide/FAQ text, index/follow, canonical, social tags, parseable schema, correct sitemap/robots and working internal links/assets. Live hosting and external schema validators are not verified.

## H. Screenshots

All screenshots are from the local production export. Mobile images are browser emulation, not physical-device captures.

- [Desktop dark empty workspace](../.audit/obj/desktop-dark-empty.png)
- [Desktop dark loaded model](../.audit/obj/desktop-dark-loaded.png)
- [Desktop dark conversion success](../.audit/obj/desktop-dark-success.png)
- [Desktop light conversion success](../.audit/obj/desktop-light-success.png)
- [Mobile dark conversion success](../.audit/obj/mobile-dark-success.png)
- [Mobile light conversion success](../.audit/obj/mobile-light-success.png)
- [Validation error](../.audit/obj/validation-error.png)
- [WebGL fallback](../.audit/obj/webgl-fallback.png)
- [Installed Chrome narrow viewport](../.audit/obj/chrome-mobile.png) and [Edge narrow viewport](../.audit/obj/edge-mobile.png)

## I. Remaining issues and trade-offs

1. Mobile median LCP exceeds 2.5 seconds and first-load JS is larger. The 95 mobile performance median meets the score target, but the range includes a 93 run. No field INP measurement exists.
2. Live production headers/redirects, CDN behavior and external schema validation remain unverified. The available web tool could not access those URLs.
3. WebKit stalled twice in this Windows harness, including a no-WebGL attempt. Firefox was absent. Safari and real mobile devices require separate verification.
4. Geometry limits and conservative ASCII/working-memory estimates can reject otherwise valid very large files. Smaller mobile devices may have less memory. Non-planar/free-form/line-continuation extensions require external preparation.
5. Edge-incidence diagnostics cannot prove printability, vertex manifoldness, correct shell nesting or absence of self-intersections. No automatic repair is performed.
6. Settings re-inspection reparses the File in a new worker. This costs time on dense meshes but makes cancellation, reset and stale-response handling straightforward.
7. Optional batch/ZIP, axis transformations, bounding-box overlay, before/after comparison and direct model handoff are deferred. No placeholder controls were added.
8. Existing repository lint configuration does not enable the Next ESLint plugin; the build emits its prior advisory. TypeScript compilation and configured lint both pass.

## J. Release decision and Git

**CONDITIONAL PASS for implementation review.** Local engineering, conversion, UI, accessibility, privacy and static SEO gates passed. Performance and external/browser verification have the limitations above. **Production release remains on hold; no preview deployment, production deployment or push was performed.**

Focused commits:

1. `a99a9d8` — Validate and triangulate OBJ surfaces before STL export.
2. `31612a0` — Build cancellable OBJ inspection and conversion workspace (including diagnostics and typed jobs).
3. `9e116d4` — Track OBJ workflow events through existing consent controls.
4. `afc9953` — Expand OBJ conversion guidance and preserve canonical SEO.
5. Validation/documentation commit: the commit containing this report; its identifier is supplied in the final response and available with `git log -1 -- docs/obj-delivery.md`.

Reproduce with `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`; after the build completes, serve `out` using `node scripts/audit-server.mjs out 4211`. Then run `node scripts/obj-browser.mjs`, `node scripts/obj-edge-browser.mjs`, `node scripts/obj-resilience.mjs`, `node scripts/obj-performance.mjs`, `node scripts/obj-benchmark.mjs` and `npm run audit:seo`. Run builds without an audit concurrently reading `out` on Windows. Set `OBJ_URL` or `CHROME_PATH` as needed for another environment.
