# ThreeMelo 3D Graphing Calculator — delivery report

Date: 2026-11-29. Implementation is local to this checkout. **Nothing was pushed or deployed.**

## A. Executive summary

The original single-surface calculator has become a bounded, browser-local mathematical workspace. It supports explicit surfaces, parametric surfaces, parametric curves, implicit zero sets and labeled XYZ collections; up to eight independently configured expressions; safe arithmetic parsing; cancellable worker sampling; coordinate inspection; contours; geometry and image exports; versioned sharing and persistence; and a 27-example gallery.

The route, Next.js static-export architecture, existing brand tokens, global header/footer, favorites, tool-link sharing, consent integration and deployment configuration were preserved. Three.js is still loaded dynamically, now when the graph viewport becomes visible. No backend, account system, paid API or runtime dependency was added. No advertising placements or deployment settings were changed.

## B. Before and after

| Category | Before | After | Supporting evidence |
|---|---|---|---|
| UI/UX | Legacy controls and four preset buttons | Two-panel workspace, mobile quick input, collapsible settings, history, camera toolbar, actual geometry previews | Baseline and final screenshots in `.audit/graph/` |
| Mathematical accuracy | Undefined samples omitted, but poles could be bridged; degenerate pole triangles retained | Closed bounded grammar; mid-edge discontinuity checks; Float32-aware degeneracy rejection; periodic vertex welding; implicit extraction tests | `tests/graph*.test.mjs` |
| Functionality | Explicit/parametric surfaces, one expression, PNG | Five graph types, eight entries, parameters, contours, inspection, PNG/OBJ/STL/GLB, share and save | `browser.json`, `edge-browser.json`, `viewer-roundtrip.json` |
| On-page SEO | Surface-only metadata; longer H1 | Exact H1, accurate five-mode content, dedicated social metadata and stable schema IDs | Static HTML and browser metadata assertions |
| Content quality | Short explanation and five FAQs | Graph-type reference, notation conventions, worked examples, accuracy limits, 20 visible FAQs | `components/graph/Content.jsx`, `lib/graph/content.mjs` |
| Internal linking | Irrelevant text/logo recommendations | Contextual CSS Transform, Vase and Model Viewer links; existing incoming links retained | `docs/graph-internal-links.md` |
| Technical SEO | Canonical, robots and sitemap already sound | Preserved slash policy/indexability; server-rendered examples; no invented sitemap timestamps | `tests/seo.test.mjs`, local HTTP checks |
| Performance | Main-thread sampling and continuous render scheduling | Worker jobs, cancellation, typed arrays, result reuse, on-demand rendering, deferred WebGL and bounded exports | Performance and interaction JSON; GPU resource audit |
| Accessibility | Basic labels and status messages | Explicit names, native disclosures, numerical tables, non-canvas evaluation, keyboard controls, reduced-motion-aware gallery navigation | Axe scans in both themes; keyboard/fallback browser checks |
| Code quality | Parser, renderer and UI concentrated in three small files | Separate parser, schema, samplers, exports, renderer, worker, editor/settings/gallery/content modules | Build, lint, type checks and 408 repository tests |

These comparisons describe actual changes. There was no original-page Lighthouse run; the initial-upgrade performance score is not presented as the original baseline.

## C. Files and architecture

### New application files

- `app/3d-graphing-calculator/graph.css`: styles scoped to the calculator.
- `components/graph/EquationEditor.jsx`: plain-text editor, normalized preview, function suggestions, cursor keypad and per-entry settings.
- `components/graph/WorkspaceSettings.jsx`: parameters, appearance, export controls.
- `components/graph/Gallery.jsx`: category filtering and explicit add/replace preset behavior.
- `components/graph/Content.jsx`: server-rendered educational content.
- `components/graph/useWorkspace.js`: validation, 30-step history, restoration, persistence and worker lifecycle.
- `components/graph/graph-worker.js`: isolated generation with transferable typed buffers.
- `components/graph/renderer.js`: direct XYZ/Z-up rendering, camera projections, guides, inspection, PNG and resource cleanup.
- `lib/graph/parser.mjs`: allowlisted arithmetic grammar, normalization and complexity budgets.
- `lib/graph/config.mjs`: entry/workspace validation, limits, parameters and versioned URL encoding.
- `lib/graph/sampling.mjs`: separate surface, curve, implicit and point generation; contour extraction.
- `lib/graph/render-geometry.mjs`: indexed geometry, welding, normals, colors and disposal.
- `lib/graph/exports.mjs`: actual sampled surface exports through Three.js exporters.
- `lib/graph/presets.mjs`: 27 mathematically defined examples.
- `lib/graph/content.mjs`: shared visible/schema FAQ content.
- `lib/graph/types.ts`: graph, workspace, camera and result contracts.

### New verification and documentation files

- `tests/graph-upgrade.test.mjs` and `tsconfig.graph.json`.
- `scripts/graph-assets.mjs`, `scripts/graph-browser.mjs`, `scripts/graph-edge-browser.mjs`, `scripts/graph-performance.mjs`, `scripts/graph-interaction.mjs`.
- This report, `docs/graph-audit.md`, `docs/graph-internal-links.md`, `docs/graph-content-roadmap.md`.
- Baseline/final screenshots, actual export files, browser JSON, Lighthouse JSON and command logs in `.audit/graph/` and `.audit/graph-*.log`.
- `public/graph-presets/*.svg`: plane, inclined, paraboloid, saddle, cone, sine, wave, ripple, damped, gaussian, decay, hill, sphere, torus, cylinder, mobius, helicoid, parametric-cone, helix, trefoil, lissajous, circle, spiral, implicit-sphere, ellipsoid, double-cone, hemisphere. All 27 are generated from sampled coordinates, not decorative mockups or separate WebGL canvases.

### Modified and removed files

- Replaced `components/GraphEditor.jsx` and expanded `app/3d-graphing-calculator/page.jsx`.
- Kept `lib/graph.mjs` as a compatibility entry point for existing imports.
- Updated `lib/catalog.mjs` for real supported exports and related tools.
- Extended the existing event allowlist in `lib/analytics.mjs`; no new tracker or page-view container.
- Replaced `public/social/3d-graphing-calculator.png` with a genuine sampled torus image and branding (1200 × 630).
- Updated `package.json` with graph browser/type-check commands; dependencies are unchanged.
- Updated `tests/graph.test.mjs` for the expanded grammar and removed degenerate triangles; updated registry discovery and extracted-content expectations in `tests/discovery.test.mjs` and `tests/deployment.test.mjs`.
- Removed the superseded `components/graph-engine.js`.

The mathematical core has checked JSDoc/TypeScript contracts through `tsconfig.graph.json`. It retains repository-compatible JavaScript modules; this is not a claim that the entire JSX application was migrated to strict TypeScript.

## D. Feature verification and limits

Implemented and exercised: all five modes; independent equations, rename/duplicate/remove/hide/reorder; per-entry domains, resolution, color, opacity and wireframe; height coloring; safe parameter bounds; contours; direct evaluation and mesh raycasts; perspective/orthographic and mathematical plane views; fitting, fullscreen, grid/axes and display scales; undo/redo; explicit invalid/stale/empty states; storage failure and renderer recovery; sharing; PNG and actual mesh export.

The parser permits arithmetic only, requires function parentheses and defines `ln`/`log` as natural logarithms. It supports all requested functions, Unicode π and powers, and controlled implicit multiplication. Precedence is documented, including `-2^2 = -4` and `1/2x = (1/2)*x`. It uses no `eval()` or generated functions. Limits: 300 characters, 256 tokens, 192 expression nodes, 32 nesting levels. Domains are bounded to ±1000; supported coordinate magnitude is 10,000. Sampling ranges are 10–120 for surfaces, 32–2000 for curves and 8–48 for implicit grids. A result is limited to 240,000 triangles; the workspace holds at most eight graphs. Point collections allow 500 rows, with the first 50 labels drawn.

Implicit extraction uses six conforming tetrahedra per voxel with shared-edge interpolation. Contours use the piecewise-linear triangulated explicit surface, including only valid triangles, then project onto XY. Neither method provides symbolic or exact analytical geometry.

Known numerical/rendering limits are visible in the page: finite sampling misses some discontinuities and small features; heuristics can omit legitimate sharp nonlinear changes; singular/degenerate regions may be incomplete; Float32 geometry can lose small details at large offsets; sampled extrema are not global extrema; transparency sorting and nonorientable-surface normals have limitations.

PNG supports 1280×720, 1920×1080 and bounded 3840×2160 exports. Standard, 1080p, 4K, transparent background and equation annotation were tested. The live render size is restored after export. OBJ/STL/GLB contain visible surface triangles only: no points, curves, projected contours, guides or display-only scale. Z-up mathematical coordinates are retained; some viewers assume Y up. GLB viewers conventionally interpret units as meters, but no physical calibration is implied. Open surfaces are not guaranteed watertight or printable.

Sharing is version 1, validated and bounded to 32,000 encoded characters. Explicit share links take precedence over local storage, including fragment changes on an already-open page. Invalid links do not overwrite the last saved workspace. Copy/share contains plotted state, not invalid drafts. Local storage writes wait for valid generation and are debounced. Camera movements are not added to undo history.

Intentionally deferred optional work: parameter play/pause animation and adaptive low-resolution animation previews. There are no disabled or fake animation controls. Plain-text editing remains the primary interface; the equation preview uses lightweight styled notation rather than a full symbolic typesetter.

Additional verification needed: actual iOS/Android devices, Safari and Firefox interaction/graphics, screen-reader usability, long-duration heterogeneous-device memory behavior, production hosting responses and field Core Web Vitals. Automated browser emulation does not substitute for those checks.

## E. SEO delivery

- **Title:** `3D Graphing Calculator – Free Online 3D Plotter` (absolute title).
- **Description:** `Plot 3D equations, functions and parametric surfaces online. Explore interactive XYZ graphs, customize your visualization and download high-quality images.`
- **Canonical:** `https://threemelo.com/3d-graphing-calculator/`.
- **H1:** `3D Graphing Calculator` — exactly one.
- **Heading structure:** workspace → examples → how-to → supported types → equation reference → functions → XYZ explanation → representations → applications → accuracy → FAQs → support → related workspaces. Type subsections use H3.
- **Schema:** WebPage, WebApplication, BreadcrumbList and FAQPage with stable IDs; existing global Organization remains. No ratings, reviews, awards or invented credentials. FAQ schema does not imply eligibility for Google FAQ rich results.
- **Indexability:** local HTTP 200; no noindex; robots allows `/`; canonical in the sitemap exactly once; no invented lastmod; slashless local route redirects 308; no graph payload URLs added to sitemap.
- **Social:** dedicated Open Graph and Twitter summary-large-image metadata; real local 1200×630 PNG returns successfully.
- **Rendered HTML:** all educational text, FAQs, equations and default gallery examples are available in static output. Gallery filters remain progressive browser behavior.
- **Links:** see `graph-internal-links.md`. Homepage, directory/category fragment and existing individual-tool links reach this route. All tested outgoing destinations are real routes with HTTP 200 in the local export.

## F. Tests and measurements

Baseline commands: `npm test` (398 passed), `npm run lint`, `npm run typecheck`, `npm run build` (all passed). Six baseline widths: 360, 390, 768, 1024, 1440 and 1920. Evidence is in `.audit/graph-baseline-*.log` and `baseline-*.png`.

Final verification commands:

```text
npm run build
npm run lint
npm run typecheck
npm test
node --test tests/graph*.test.mjs
node scripts/audit-server.mjs out 4186
node scripts/graph-assets.mjs
node scripts/graph-browser.mjs
node scripts/graph-edge-browser.mjs
node scripts/graph-interaction.mjs
node scripts/graph-performance.mjs
git -c safe.directory=D:/Abdullah/SAAS/threemelo diff --check
```

Build, lint, repository type checking and the new checked-JavaScript mathematical contracts pass. The full suite passes **408/408** tests; **18** are graph-specific tests, with parameterized subcases covering all 27 presets and the requested grammar/security/domain/geometry cases. No runtime dependencies were added. Next emits its existing ESLint-plugin detection warning; the standalone lint command passes.

The Chromium main suite passes **14 grouped workflows**, covering the full editor, modes, sliders, cameras, contours, keyboard input, sharing, persistence, invalid inputs, all exports, responsive layout, both themes and context recovery. No page exceptions or console errors were observed. Nine viewport widths pass both page-overflow and toolbar-clipping checks: 320, 360, 390, 430, 768, 1024, 1280, 1440 and 1920. Axe reports zero WCAG A/AA rule violations in the calculator page in dark and light themes; this is not full WCAG conformance certification.

Six additional Chromium stress/fallback/link workflows pass. After repeated sphere/torus replacement, the measured GPU resources stayed at 11 buffers and 8 textures at iterations 2, 12 and 22. Collected JS heap rose from approximately 8.41 MB to 8.92 MB during that test, remaining within the stated bound; this is evidence of bounded behavior in the tested sequence, not proof against all leaks.

OBJ, STL and GLB exported sphere files reload through Three.js loaders and through the existing ThreeMelo Model Viewer UI. The viewer reports 8,064 triangles, 4-unit diameter on each axis, zero degenerate faces and a closed/oriented edge check for this sphere. This does not imply every supported surface is closed.

Firefox could not launch because its executable is not installed. The installed WebKit runtime exceeded the setup timeout and could not be verified. Those are explicitly recorded, not counted as passing cross-browser tests. Live production access was unavailable through both the web tool and browser network policy.

Production-build route estimates: **5.86 → 21.9 kB** for route code and **113 → 129 kB** first-load JS. The added features increase the small UI bundle; heavy rendering and exporters stay deferred. These Next estimates do not describe all bytes loaded after graph interaction.

The isolated mobile Lighthouse run recorded **100 performance / 100 accessibility / 100 best practices / 100 SEO**, with LCP **1.11 s**, CLS **0.001264** and TBT **68.5 ms**. See the full `lighthouse.json` and `performance.json` for the current run. This lab configuration initially sees the compact mobile controls; WebGL starts when the viewport is scrolled into view. It is not a claim of a 100 score during complex rendering or of field CWV compliance. An earlier in-progress run scored 60 performance while eagerly initializing graphics; it is retained as `lighthouse-initial.json`.

Separate cold-interaction measurements in headless mobile emulation: WebGL became ready approximately **275 ms** after scrolling into view; three explicit resamples at resolution 60 took **276–293 ms** including the 160 ms debounce; a resolution-28 implicit sphere took **432 ms**. These are local observations, not device guarantees or INP field measurements. Detailed results live in `interaction.json`.

## G. Evidence-based quality assessment

| Category | Assessment / 10 | Remaining gap |
|---|---:|---|
| UI/UX | 8.5 | Physical-device and broader user testing |
| Mathematical reliability | 8.5 | Finite-sampling and Float32 limits; no symbolic guarantees |
| Functionality | 9 | Optional parameter animation deferred |
| On-page SEO | 9 | Production fetch validation still required |
| Content | 9 | Future worked guides are a roadmap, not published material |
| Internal linking | 9 | No existing dedicated math-guide cluster |
| Technical SEO | 8.5 | Deployed host redirects/status not accessible here |
| Performance | 8.5 | Strong local lab result; field and low-end-device rendering unmeasured |
| Accessibility | 8.5 | Automated checks pass; screen-reader and nonvisual 3D exploration remain limited |
| Code quality | 8.5 | Checked core contracts, but retained JSX/JavaScript conventions rather than a complete strict-TS migration |

Overall engineering assessment: **8.5/10**, not an unsupported claim of perfection. The numerical and environment limitations are documented, and no missing feature is represented by a simulated control.

## H. Deployment readiness

**Ready for review and deployment with documented verification limitations.** Core local build and Chromium quality gates pass. Complete the remaining Safari/Firefox, physical-device and production-host checks when those environments are available. Deployment still requires the user’s approval; no push, publish or hosting mutation was performed.
