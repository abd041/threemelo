# ThreeMelo vase studio — delivery report

Date: 2026-11-29. Local implementation in the existing Next.js static-export repository. No deployment, push, account, backend, paid API or new dependency was added. Earlier graph-studio changes remain intact.

## A. Baseline findings

The original tool generated valid hollow meshes for four profiles and exported binary/ASCII STL. Its seven dedicated tests and the full 408-test baseline passed. However, geometry generation and mesh analysis ran synchronously on the main thread; every edit refitted the camera; rendering continued continuously; STL export depended on the WebGL engine; and exported height followed Y rather than the usual printing Z axis. Numeric edits applied intermediate empty/invalid values immediately. There were no presets, spiral envelopes, indexed topology diagnostics, local projects, history, sharing, custom profiles or printer-bound warnings. Guidance was short and explicitly instructed users to rotate Y-up exports. See [baseline audit](vase-audit.md).

## B. Implemented changes

### Product and interaction

- Compact introduction, canonical printing breadcrumb, native controls, existing favorite/link actions, and a 320 px desktop sidebar. Mobile puts the preview and camera controls before presets/settings, measured results and downloads.
- Fourteen distinct editable presets with thumbnails generated from actual meshes. Gallery links encode configurations in fragments on the existing route.
- Ten profile families including an ordered custom-point editor. The 2D curve uses the same bounded smoothstep interpolation for the control profile; pointer dragging has numeric alternatives. Three to ten points, fixed endpoint heights and minimum point separation prevent inversion and interpolation overshoot.
- Seven cross-sections; eight surface patterns; body/base/opening/neck/shoulder dimensions; curvature, taper, flare, twist, phase, rounding, aspect and pattern controls. Irrelevant controls are hidden. Radial polygon rounding is described accurately, not advertised as a constant-radius fillet.
- Bounded numeric drafts commit on blur/Enter. Sliders preview at draft resolution and group changes into one history transaction. Undo/redo retains up to 30 meaningful states, with shortcuts excluded from native inputs.
- Deterministic seeded randomization for whole design, shape, pattern or appearance, preserving construction mode. Twenty named browser-local saves, load/rename/delete, last-session restoration, strict versioned JSON import/export and share links. Blocked storage leaves geometry and portable JSON available.

### Preview and performance architecture

- Locally lit Z-up Three.js scene, smooth indexed normals, flat faceted shading, material/color previews, grid, bounding-box and measured dimension readouts, wireframe, visual cutaway, orbit/pan/zoom, touch-scroll toggle, front/side/top/isometric cameras, fit/reset, zoom buttons and fullscreen.
- The camera stays in place when geometry changes. Materials and print-reference settings do not rebuild geometry. Rendering is invalidated by actual changes; there is no permanent animation loop.
- The route preloads the existing local Inter/Space Grotesk fonts using Next font loading, with adjusted optional fallbacks to prevent late font swaps. Three.js starts once at least half of the canvas is visible. This avoids initializing graphics when only the preview header or a few pixels are on screen. Geometry and exports remain independent of WebGL.
- Preview workers are terminated when superseded; request IDs reject stale results. Export builds its chosen quality independently and performs full topology validation before creating a file. Cancel terminates the export worker. Geometry/material/buffer disposal is explicit.

### Geometry, statistics and printing

- Pure strict TypeScript modules generate indexed meshes with shared angular seams. Coordinates are millimeters, centered on XY, Z up and base Z=0. The original `lib/vase.mjs` remains as a legacy compatibility API and baseline benchmark; the live editor uses the new pipeline.
- Standard hollow mode builds outer/inner walls, a rim, a solid bottom and the cavity floor. Wall thickness is a **radial offset**, not an exact normal offset. Outer and inner height/angle grids are aligned above the base.
- Spiral mode builds a capped **solid envelope** with no inner wall. The slicer determines the printed wall, bottom layers and absent top. Hidden hollow-mode wall/base controls do not imply physical spiral settings.
- Validation checks finite coordinates, valid indices, triangle degeneracy, duplicate faces, boundary/non-manifold edges, shared-edge orientation, connected components and positive signed volume. Radius collapse and invalid configuration block generation; a previous valid preview is clearly marked and cannot be exported as the current design.
- General triangle self-intersection and minimum normal wall thickness are explicitly **not checked**. A passed topology check is not a printability certificate.
- Live actual bounds, triangles/vertices, surface area, signed material/envelope volume, radial mouth/base measures, hollow cavity capacity and estimated hollow material mass. Spiral envelope volume is never presented as filament consumption.
- Density references reuse the site's approximate PLA/PETG/ABS/ASA values and allow custom density. Mass excludes supports, brim/purge and slicer-specific fill decisions. No invented print-time estimate.
- Four printer presets and custom dimensions; coherent scale-to-fit scales physical walls/base/texture along with the silhouette. Warnings distinguish thin walls/base, narrow footprint, tall proportions, sampled downward slopes, high mesh count and printer overflow from structural mesh errors.

### Export and privacy

- Binary STL has the expected 84 + 50 × triangle-count layout, finite face normals and little-endian coordinates. ASCII STL is retained. OBJ is a real mesh export.
- Following the [3MF Core Specification](https://github.com/3MFConsortium/spec_core/blob/master/3MF%20Core%20Specification.md), 3MF is an actual compressed OPC package with content types, root relationship, a model part, indexed vertices/triangles, `unit="millimeter"`, an object resource and a build item. It contains geometry, not a printer profile or slicing instructions.
- JSON preserves editable settings; PNG captures the current preview. PNG alone needs WebGL. Filenames are sanitized and object URLs revoked.
- Existing consent-gated analytics now recognize 3MF and receive categorical mode, preset, randomize, validation, export, save/import and share events. No geometry, settings, project names or uploaded content are sent. Existing advertising and consent components are preserved; no new ad or affiliate placement was fabricated.

## C. Files and architectural changes

| Files | Purpose |
|---|---|
| `lib/vase/config.ts`, `profile.ts`, `geometry.ts`, `validation.ts` | Strict schema, bounded shape math, two mesh constructions and actual validation/statistics |
| `lib/vase/presets.ts`, `exports.ts`, `package-3mf.mjs` | Presets/randomization, serializers and 3MF packaging using Three.js's existing bundled compression library |
| `components/vase/useWorkspace.js`, `vase-worker.js` | History, persistence, share/import validation, cancellation and off-main-thread work |
| `components/vase/renderer.js` | Deferred, on-demand Z-up renderer with cleanup and WebGL fallback |
| `components/VaseEditor.jsx`, `components/vase/Settings.jsx`, `Field.jsx`, `ProfileEditor.jsx` | Responsive editor orchestration, progressive settings and accessible numeric/profile controls |
| `components/vase/Content.jsx`, `Gallery.jsx`, `lib/vase/content.mjs` | Static original guidance, actual preset gallery and visible/schema-shared FAQ data |
| `app/3d-vase-generator/page.jsx`, `vase.css` | Existing route, metadata/schema and scoped responsive styling |
| `public/vase-presets/*.webp`, `public/social/3d-vase-generator.png` | Fourteen generated geometry thumbnails and unique 1200 × 630 social image |
| `app/stl-viewer/page.jsx` | One relevant incoming link paragraph; no viewer behavior changes |
| `lib/catalog.mjs`, `lib/analytics.mjs`, `package.json` | Correct formats/related tools, privacy-safe 3MF event support and browser-test command |
| `tests/vase-studio.test.mjs`, `tests/deployment.test.mjs` | New mathematical/export stress suite and discovery of extracted static vase content |
| `scripts/vase-{assets,browser,edge-browser,performance,benchmark,evidence}.mjs` | Reproducible generated assets, browser workflows, independent readers, lab measurements and screenshot evidence |
| `docs/vase-{audit,internal-links,delivery}.md` | Baseline, linking roadmap and delivery evidence |
| Removed `components/vase-engine.js` | Replaced the coupled main-thread generation/render/export engine with dedicated modules |

Existing JSX/JavaScript conventions are retained around a strict typed mathematical core. No TypeScript `any` escape hatches were introduced. The numeric HTML `step="any"` is an input attribute, not a type bypass.

## D. Verification

- `npm test`: **904 passed**, including 496 new vase tests and all earlier graph/site tests.
- `npm run lint`: passed.
- `npm run typecheck`: passed, including strict new TS modules and all existing project configurations.
- `npm run build`: passed; the route remains statically prerendered. Existing npm `timeout` configuration and Next/ESLint-plugin discovery warnings are environmental/configuration warnings, not new build failures.
- `node scripts/vase-browser.mjs`: **13 grouped Chromium workflows passed**. Numeric errors/history, presets, profiles, patterns, camera/cutaway/touch/fullscreen, printing modes, six exports, project lifecycle, sharing/import errors, scaling, responsive layouts, accessibility and WebGL recovery.
- `node scripts/vase-edge-browser.mjs`: **7 grouped stress/integration workflows passed**. Worker invalidation, persistent geometry errors during appearance edits, last-valid-preview behavior, appearance reuse, idle rendering, repeated disposal, independent 3MF readers, blocked storage, no-WebGL model export, links/schema/content.
- Geometry tests include 84 preset × mode × quality cases, 240 deterministic randomized cases, and 160 profile × pattern × mode cases cycling through every cross-section. Analytic hollow and solid cylinders, capacity, profile bounds, malformed projects, collapse, invalid coordinates/indices, reverse winding, missing/duplicate faces and disconnected components are covered.
- Analytic hollow-cylinder target: π(40² × 150 − 38² × 148) mm³. High-resolution material volume and cavity capacity agree within 0.02%; the finite polygon approximation is not called exact.
- Binary and ASCII STL round-trip through the independent Three.js STL reader. OBJ is read by its independent loader. 3MF package XML/relationships are checked, and Three.js's 3MF reader independently opens both modes with the expected triangle count and Z bounds. No external slicer was found in the checked Program Files locations; actual Cura/PrusaSlicer/Bambu/Orca acceptance is unverified.
- Nine widths: **320, 375, 390, 430, 768, 1024, 1280, 1440, 1920 px**. No horizontal overflow; preview precedes settings on mobile.
- Axe WCAG 2/2.1/2.2 A/AA checks: **zero violations in dark and light themes** after allowing theme transitions to settle. Keyboard numeric editing, validation, shortcuts, camera buttons and non-drag profile controls are exercised. This does not replace real screen-reader or physical-device testing.
- Firefox executable is missing. The installed WebKit runtime stalls during setup and exceeded a bounded 12-second probe. Neither engine is represented as passed.

Machine-readable evidence and command logs are under `.audit/vase/` and `.audit/vase-*.log`.

## E. Screenshot evidence

All links are repository-relative local artifacts. Baseline has no preset library, custom-point editor or equivalent validation panel; no artificial “before” version of those features is supplied.

- [Before desktop](../.audit/vase/before-1440.png) / [after desktop](../.audit/vase/after-desktop.png) / [focused workspace](../.audit/vase/after-desktop-workspace.png).
- [Before mobile](../.audit/vase/before-390.png) / [after mobile workspace](../.audit/vase/after-mobile-workspace.png).
- [Preset library](../.audit/vase/after-gallery.png), [advanced profile](../.audit/vase/after-profile.png), [geometry information](../.audit/vase/after-validation.png), [dimension overlay](../.audit/vase/after-dimensions.png), [export controls](../.audit/vase/after-export.png), [light theme](../.audit/vase/after-light-workspace.png).
- Exact viewport captures use `before-{width}.png` and `after-{width}.png`. The baseline includes all eight requested dimensions; the after suite also includes 1920 px.

## F. Performance measurements

These are local lab measurements, not field Core Web Vitals. Mobile uses Lighthouse simulated throttling; desktop uses a 1440 ? 900 viewport and unthrottled local execution. Both final runs scored **100 accessibility / 100 best practices / 100 SEO**.

| Lab measurement | Before | Final measured run |
|---|---:|---:|
| mobile performance | 82 | 75 |
| mobile LCP | 2.91 s | 1.52 s |
| mobile CLS | 0.001110 | 0.000032 |
| mobile TBT | 515 ms | 1224 ms |
| mobile host CPU benchmark index | 3201 | 1052.5 |
| desktop performance | 87 | 53 |
| desktop LCP | 0.27 s | 2.34 s |
| desktop CLS | 0.000395 | 0.000194 |
| desktop TBT | 307 ms | 500 ms |
| desktop host CPU benchmark index | 1735 | 1016 |

The lower final speed scores are reported rather than hidden. CPU benchmark indices show that the final host was substantially slower than the baseline, so raw before/after speed deltas cannot establish a code regression or improvement. An earlier implementation run scored 88 mobile / 96 desktop; a later slow-host run scored 58 / 55 and exposed font-induced CLS of 0.27. Preloading the existing local fonts with adjusted optional fallbacks reduced final mobile CLS to 0.000032. Full reports for all those stages remain in the audit directory. Main-thread hydration and graphics startup still warrant profiling on a stable low-end device.

The Next build reports **5.24 kB to 16.6 kB route JS** and **112 kB to 124 kB first-load JS**. Three.js/OrbitControls and export compression are deferred chunks; the added editor features carry a modest initial bundle cost, not a claim of bundle shrinkage. No dependency was added.

A controlled same-shape CPU benchmark compares the legacy and new straight hollow cylinder (height 120 mm, diameter 80 mm, wall 2 mm, bottom 3 mm), one warmup plus 15 sequential runs. Default tessellation differs: 25,088 versus 34,584 triangles. Generation plus checking medians were **113.6 ms to 115.2 ms**. The new pass performs more structural checks and runs in a worker in the app. Legacy STL serialization alone took 5.6 ms; new STL serialization **including full export validation** took 134.0 ms, and validated/compressed 3MF took 400.2 ms. These are different workloads and are deliberately not represented as an export speedup.

Browser observations, including automation, scrolling and debounce:

- Cold desktop ready, including WebGL: 760 ms.
- Committed height update, including debounce (160 mm): 360 ms.
- Committed height update, including debounce (170 mm): 859 ms.
- Committed height update, including debounce (180 mm): 1059 ms.
- stl generation, full validation and download: 528 ms.
- 3mf generation, full validation and download: 658 ms.
- Cold mobile preview activation after scrolling canvas into view: 52 ms.

These are local samples, not P95 INP, frame-rate promises or mobile hardware measurements. Repeated replacement at iterations 2/10/20 retained **5 GPU buffers, 4 textures and 0 live workers**. Garbage-collected heap samples were approximately **7.58 / 7.70 / 7.78 MB**. Idle render-frame activity stopped; appearance changes did not start workers. Replaced geometry is disposed and old workers terminated. See benchmark.json, interaction.json, edge-browser.json and performance.json for the raw observations.

## G. SEO and discovery verification

- Title: **Free 3D Vase Generator – Custom STL Maker | ThreeMelo**.
- Description: **Design custom 3D-printable vases online. Adjust shape, size, patterns and spiral twist, preview your model in 3D and download a free STL file.**
- One H1: **Free Online 3D Vase Generator**.
- Canonical: `https://threemelo.com/3d-vase-generator/`.
- Server-rendered WebPage, WebApplication, BreadcrumbList and FAQPage with stable IDs; the 17 schema answers share their data with visible FAQs. No fake ratings or review counts.
- The educational article and expanded FAQs contain **1,665 words** in the measured rendered output. Content explains radial thickness, modes, measured bounds, units, mass/capacity limitations, printing workflow, materials, troubleshooting and actual site terms.
- Unique actual-geometry 1200 × 630 OG/Twitter artwork. No remote asset service is required by the app.
- Existing sitemap includes the canonical route without a fabricated last-modified date. Existing robots/index/follow behavior is retained.
- Four direct contextual incoming routes: print-cost calculator, lithophane maker, STL viewer and STL volume calculator. Eight registry tools link to the vase generator, including the graph calculator and G-code viewer.
- Five contextual outgoing tool links all resolve locally with HTTP 200, as do Home, directory, Terms and Contact. See [linking plan](vase-internal-links.md) for implemented links and future evidence-based content ideas.
- Public-host access was unavailable through the provided web environment. Live redirects, production headers, deployment status and Google rich-result behavior are not claimed verified. No ranking or AdSense approval is promised.

## H. Limits and quality assessment

Remaining limits are visible in the product: finite mesh sampling, radial rather than minimum-normal wall thickness, general self-intersections not checked, approximate densities, non-guaranteed watertightness, and slicer-dependent spiral compatibility. The cutaway is an uncapped visual clipping plane and never changes exported geometry. A preview finish is not a material specification.

Optional GLB, orthographic projection, exact fillets, direct tool-to-tool file transfer and ultra resolution are not included. The delivered formats are STL, 3MF, OBJ, JSON and PNG. No dead controls imply those optional features exist. The 3MF priority is a real standards-based mesh package rather than a renamed STL.

Physical prints are required to establish extrusion reliability, minimum practical wall thickness, overhang quality, bed adhesion, strength, leakage and a slicer's continuous spiral path. Desktop Chromium emulation does not establish physical mobile performance or full screen-reader accessibility.

| Category | Weight | Score / 10 | Remaining qualification |
|---|---:|---:|---|
| Geometry accuracy and reliability | 20% | 9 | Finite sampling; general self-intersection and minimum normal wall thickness untested |
| Core functionality and export | 20% | 9 | Independent readers pass; external slicer acceptance still unverified |
| UI and UX | 15% | 9 | Broad user testing remains |
| 3D printing readiness | 10% | 8 | Physical print, extrusion and water-retention evidence absent |
| SEO and content | 10% | 9 | Live production host and search-engine processing unverified |
| Mobile responsiveness | 10% | 9 | Nine emulated widths pass; real phones untested |
| Performance | 5% | 7 | Stable-host and low-end-device profiling required; final lab speed results remain mixed |
| Internal linking | 5% | 9 | Workflow links complete; future technical articles need original evidence |
| Accessibility | 5% | 8.5 | Automated and keyboard checks pass; full assistive-technology audit outstanding |

**Weighted overall: 8.775/10, rounded to 8.8/10.** The formula is the sum of each score multiplied by its weight. This is an evidence-based engineering assessment, not a 10/10 certification.

The implemented studio is ready for code/product review with these limits. No push, publish or deployment was performed. The final local audit server is stopped after verification; use the normal project development command to reopen the app.
