# ThreeMelo STL Viewer upgrade — delivery report

Date: 2026-12-02 (audit started 2026-12-01). Scope: repository implementation and local production-export verification. No deployment was performed.

## Implementation

The STL route now has a full-width, responsive inspection workspace, a compact hero, an intentional empty state, collapsible controls and an export shortcut. The viewport comes first on phones. Existing branding, dark/light themes, global navigation, favorites, copy-link action, support navigation and consent behavior remain available.

The implementation separates typed parsing, geometry mathematics, units, worker messages, React interaction state, Three.js rendering and indexable content. No dependencies, paid APIs, authentication, database, backend processing or ad scripts were added. Existing shared STL helpers and the legacy engine remain untouched because the volume calculator still uses them.

### Files

- `app/stl-viewer/page.jsx`: metadata, hero, canonical route, structured data and server-rendered content composition.
- `components/STLViewer.jsx`: lazy viewer boundary and reserved loading space.
- `components/stl/Viewer.tsx`: file lifecycle, cancellation, controls, explicit unit choices and local downloads.
- `components/stl/engine.js`: cameras, on-demand rendering, overlays, measurement picking, clipping, overhang shader, screenshots and GLB.
- `components/stl/worker.ts`: parsing, diagnostics, normals and STL/OBJ export away from the main thread.
- `components/stl/Content.jsx`, `stl.css`: original education/FAQ/workflow content and responsive styling.
- `lib/stl/types.ts`, `geometry.ts`: strongly typed contracts, guarded STL parsing, topology, stable accumulation, transformations and conversion mathematics.
- `lib/analytics.mjs`: nine explicit STL event names using the existing consent-gated sanitizer.
- `tests/stl-viewer.test.mjs`: 26 deterministic tests. Existing analytics/deployment tests now inspect the relocated viewer/content as well.
- `scripts/stl-{baseline,browser,edge-browser,performance,lighthouse}.mjs`: reproducible audit and QA scripts; package scripts expose browser/performance checks.

`components/text/text.css` contains the previously requested text-tool width adjustment and is separate from this STL upgrade.

### Preserved and replaced

Binary/ASCII upload, samples, solid/wireframe/points, materials/colors, grid/axes, transparent backgrounds, camera views, uniform scaling, rotation, centering, measurements and PNG/STL/OBJ/GLB downloads remain. The auto-loaded cube becomes an explicit sample so users have a clear empty state. Original SEO topics and relevant links are expanded; the weakly related panorama link is removed. A conservative topology-qualified volume estimate replaces the previous combined signed-volume result, avoiding misleading totals for multiple shells. GLB now explicitly converts known source units to meters.

## Functionality and verification

| Feature | Status and evidence | Practical limit |
|---|---|---|
| Binary and ASCII parsing | Unit and browser tests pass, including binary headers starting with `solid` | 50 MiB and 1,000,000 triangles; strict complete ASCII grammar |
| Invalid files | Empty/truncated/count/coordinate/extension/size errors tested; previous model retained | Coordinates bounded to ±1 billion; binary length must match declared count |
| File management | Picker, drop handler, replacement, remove, reset, cube/knot and cancellation implemented | No persistent model storage |
| Cameras | Orbit/pan/zoom, fit/reset via Fit view, seven views, perspective/orthographic, fullscreen and keyboard controls tested | Orientation buttons are the equivalent orientation control; no decorative cube |
| Display | Solid, wireframe, points, edges, flat/smooth, opacity, colors, grid, axes and transparent background tested | Edges ≤50,000 triangles; smooth ≤100,000; inspection overhangs use flat face normals |
| Transforms | Translation, XYZ rotation, uniform/independent scale, centering, grounding and reset tested | Positive axis scales 0.0001–10,000; transformed exports include the applied geometry transform |
| Measurements | Raycast points, face-vertex snapping, labels/markers/lines, copy/delete/clear and transform persistence tested | Straight-line distance; latest 20 measurements; replaced models clear measurements |
| Units | Explicit unitless/mm/cm/m/in source and independent physical display units tested | Display changes do not rescale STL/OBJ coordinates; GLB requires known source units |
| Dimensions | World-axis-aligned bounds and optional arrows/labels tested | Rotation changes axis-aligned dimensions; labels avoid ordinary overlap |
| Clipping | XYZ plane, position, inversion and reset exercised in browser | Visual, uncapped, never cuts exported geometry |
| Overhangs | Threshold/reset/build-axis convention and rendered highlighting tested | +Y build direction; downward face slope below threshold from horizontal; no printability promise |
| Diagnostics | Welded vertices, boundary/non-manifold/inconsistent edges, degenerates and edge-connected components tested | Quantized native cells at extent × 10⁻⁷; topology ≤100,000 triangles |
| Area and volume | Cube/cuboid, nonuniform scale, rotation, translation, open/inconsistent/disconnected meshes tested | Volume withheld unless one closed, consistently oriented, nondegenerate component; self-intersections not checked |
| Exports | Binary STL, ASCII STL, OBJ and GLB reopened and compared | Native coordinates for STL/OBJ; GLB meters; visual-only effects excluded |
| PNG/report | PNG signatures/overlay toggle and JSON physical units tested | Raster screenshot depends on WebGL; report is local JSON, not PDF |
| Resource lifecycle | Cancellation/replacement, 20 uploads, context loss/recovery and keyboard/touch exercised | JS heap evidence is not a GPU-memory guarantee |
| Graphics fallback | WebGL-disabled browser still analyzes files and supports STL/OBJ download | 3D view, PNG and GLB need working graphics initialization |
| Privacy/analytics | Browser network checks and sanitizer tests pass | Ordinary page requests and consented coarse analytics remain; no filenames or coordinates sent |

Optional boundary/non-manifold highlighting, mesh repair, exact surface-path measurement and geometry cutting are not exposed as controls. They are not implemented.

## SEO

- Title: **Free Online STL Viewer – Measure & Inspect 3D Models | ThreeMelo**.
- Description: **Open binary and ASCII STL files locally. Measure dimensions, inspect mesh geometry and cross-sections, and export STL, OBJ, GLB or PNG. Free, no signup.**
- H1: **Free Online STL Viewer**, exactly one.
- Canonical: `https://threemelo.com/stl-viewer/`.
- JSON-LD: WebApplication, WebPage, BreadcrumbList and FAQPage, plus the existing global Organization.
- Static production HTML contains the educational content and all 15 FAQs independently of WebGL.
- Local production HTTP 200, `index, follow`, matching Open Graph URL, sitemap inclusion and allowed rendering assets verified.
- Six related workflow cards use actual published registry routes. All 16 unique internal page destinations returned 200 locally. Existing reciprocal STL links in related generators/viewers were retained; no unrelated page rewrites were needed.
- Content explains STL encodings, units, bounds, measurement, topology/volume limitations, clipping, overhang conventions, device limits and local-file privacy. No reviews, ratings or indexing claims were fabricated.

The repository-wide SEO auditor reports 14 vase `#vase=...` preset-state URLs as broken element fragments. These are outside the STL route; the checker does not understand that tool's serialized state hashes. The raw report is retained rather than silently suppressing those findings. Production DNS/CDN redirects, Google indexing and rich-result eligibility were not externally verified.

## Performance

Production build reports the STL route at **2.39 kB**, **110 kB first-load JavaScript**, including shared framework code. Three.js and the viewer engine are loaded when a file/sample is opened; geometry analysis and large STL/OBJ export use transferable worker buffers. Rendering is scheduled only when needed, and device pixel ratio is capped at 2.

Measured geometry benchmark on Node 24.4.0 / Windows x64 (synthetic separated cube triangles):

| File size | Triangles | Parse | Analyze | Binary export |
|---|---:|---:|---:|---:|
| ~100 KB | 1,998 | 2.3 ms | 16.0 ms | 8.5 ms |
| ~1 MB | 19,998 | 3.3 ms | 84.6 ms | 34.3 ms |
| ~5 MB | 99,998 | 5.1 ms | 296.1 ms | 108.4 ms |
| ~10 MB | 199,998 | 8.4 ms | 255.9 ms | 263.3 ms |
| ~25 MB | 499,998 | 18.4 ms | 566.9 ms | 474.6 ms |
| ~50 MB | 1,000,000 | 40.5 ms | 1,188.8 ms | 946.7 ms |

Topology is deliberately skipped above 100,000 triangles; area/bounds still run. These are machine-specific measurements, not guarantees for arbitrary models.

Final production browser file-picker benchmark (`edge-browser.json`) loaded the largest file in **1.35 s**, prepared binary export in **1.17 s**, and observed a maximum heartbeat interval of **41.3 ms** during that measured interaction. JS heap at that size was approximately **76.34 MiB**. After replacing it with small models, 20 repeated uploads changed the collected heap from **7.72 MiB to 7.90 MiB**, an increase of approximately **0.18 MiB**. Exact GPU memory and physical mobile-device limits were not measured. Earlier buffer-injection timings include Playwright base64 transport overhead and should not be interpreted as file-picker performance.

Final Lighthouse results are recorded in `.audit/stl/lighthouse-summary.json`:

| Laboratory profile | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |
|---|---:|---:|---:|---:|---:|---:|---:|
| Simulated mobile | 83 | 100 | 100 | 100 | 4.654 s | 0.021346 | 6 ms |
| Unthrottled local desktop | 100 | 100 | 100 | 100 | 0.220 s | 0.000726 | 0 ms |

Deferring renderer loading reduced the measured mobile initial page transfer from **1,386,794 to 637,986 bytes** (approximately **54%**), increased the mobile performance score from **77 to 83**, and reduced TBT from **214 to 6 ms**. The earlier comparison is retained in `lighthouse-before-deferred-renderer.json`. Scores vary with the host and browser; this is one before/after laboratory comparison, not a statistical field result.

Mobile LCP still needs improvement. Lighthouse identifies the existing global cookie-consent paragraph as the LCP element, and flags shared render-blocking styles, unused shared code and missing server compression/cache headers. Local static serving is uncompressed and has no production CDN cache headers; these results do not describe deployed Vercel delivery. Consent behavior was preserved. Lab LCP/CLS/TBT are not field Core Web Vitals or INP measurements.

## Tests and screenshots

- Repository suite: **1,049 passed, 0 failed, 0 skipped**, including 26 new STL tests.
- TypeScript: all repository typecheck configurations pass.
- ESLint: passes. Existing Next.js build warning about missing Next ESLint plugin remains; no errors are suppressed.
- Production build: succeeds, 41 static pages generated.
- STL end-to-end suite: 49 checks, 14 responsive/theme combinations, all four geometry export formats, all page links, no application/console errors, no model network transmission, and zero Axe violations in both themes.
- STL edge suite: 15 checks, six file sizes, repeated replacement, cancellation, fullscreen, keyboard, emulated touch and WebGL recovery.
- Existing site-wide browser audit: 32 page/theme entries, 248 width checks without overflow, six navigation/library interactions and no JavaScript errors. It reports a room-planner contrast finding and a G-code link-distinction finding; those source pages were not changed by this task.
- Existing text-tool final smoke: five checks pass, including mobile warning/export states and 39 image assets.

To reproduce production checks in PowerShell, run `npm test`, `npm run typecheck`, `npm run lint` and `npm run build`. Serve the resulting export with `python -m http.server 4189 --bind 127.0.0.1 --directory out` in a separate terminal, then set `$env:STL_URL='http://127.0.0.1:4189'` and run `npm run test:stl:browser` followed by `node scripts/stl-lighthouse.mjs`. Set `CHROME_PATH` if the local Chromium executable differs. `npm run audit:stl:performance` runs the standalone geometry benchmark.

Before screenshots: `.audit/stl/before-{1920,1440,1024,768,430,390,360}.png`. After screenshots: `.audit/stl/after-{dark,light}-{1920,1440,1024,768,430,390,360}.png`. State captures include `empty-desktop.png`, `empty-mobile.png`, `wireframe.png`, `measurement.png`, `dimensions.png`, `cross-section.png`, `overhang.png`, `diagnostics.png`, `export-panel.png`, `invalid-file.png`, `mobile-workspace.png` and `webgl-fallback.png`. PNG downloads are saved separately with and without overlays. The initial baseline includes the original cookie prompt; most interaction screenshots use explicitly rejected analytics consent to expose the workspace.

## Evidence-based quality assessment

These are engineering review scores, not certifications or predetermined 10/10 awards.

| Category | Score / 10 | Reason a perfect score is not claimed |
|---|---:|---|
| UI design | 8.5 | Dense expert controls; further usability research would help |
| User experience | 8.5 | Good recovery and defaults; no external user study |
| Desktop responsiveness | 9 | Seven tested sizes, no overflow; browser diversity untested |
| Mobile responsiveness | 8.5 | Phone layouts/touch emulated; physical devices untested |
| STL parsing | 9 | Strict deterministic tests and size safeguards; not fuzz-certified |
| Measurement accuracy | 9 | Math and real raycasting tested; STL/Float32 input precision limits remain |
| Geometry inspection | 8 | Conservative useful diagnostics; no self-intersection or wall-thickness solver |
| Export functionality | 9 | Four formats reopened; independent CAD applications not tested |
| Technical SEO | 9 | Static metadata/schema/indexability verified locally; live indexing unverified |
| On-page SEO | 9 | Descriptive structure and useful text; search performance unmeasured |
| Internal linking | 9 | All destinations resolve locally; live hosting not checked |
| Content quality | 9 | Original practical guidance; no external editorial review |
| Performance | 8.5 | Workers/on-demand rendering and measured limits; mobile/network variability |
| Accessibility | 8.5 | Axe/keyboard evidence; no assistive-technology certification or physical-device review |
| Privacy and security | 9 | Local processing and bounded inputs; no independent security audit |
| AdSense readiness | 8 | Useful content/policies/no deceptive ads; no approval guarantee or account audit |
| Code maintainability | 8 | Typed math/worker/UI separation; renderer retains repository JavaScript conventions |
| Production readiness | 8.5 | Build/tests pass locally; external browser/hosting verification remains |

## Remaining limits

- Physical Safari/iOS, Firefox, Android and independent CAD import testing are outstanding; Chromium viewport emulation is not a substitute.
- Multi-shell/nested/intersecting geometry does not get a guaranteed volume. No repair, watertight cap generation, slicing or printability guarantee.
- Complex mesh topology is intentionally not analyzed above 100,000 triangles; edge/smooth visualization limits are visible in the UI.
- Mobile laboratory LCP is 4.654 seconds in the uncompressed local test; initial shared CSS/JavaScript and cookie-banner rendering remain performance opportunities.
- GLB generation still uses the Three.js exporter on the main thread; very large exports can require additional memory/time. PNG requires a healthy WebGL context.
- Site-wide unrelated accessibility findings and vase-fragment audit limitations remain documented above.
- No live deployment, Google indexing verification, field Web Vitals, AdSense approval, screen-reader certification or GPU memory certification was claimed.

Reference used for renderer/control API behavior: [Three.js official documentation](https://threejs.org/docs/). Installed source and local tests determined the actual shipped behavior.
