# ThreeMelo 3D Text Generator delivery

Updated December 1, 2026. Route: `/3d-text-generator/`. Local implementation and static production output; no deployment or push was performed. The existing Next.js/React/Three.js architecture, consent system and other tools are preserved. No dependency, API, account service, database or paid service was added.

## Audit and resulting behavior

The original tool already produced real extruded typography and working PNG, JPEG, GLB, OBJ and STL files. Its principal gaps were per-event history, lenient unversioned imports, main-thread geometry, continuous rendering, limited camera/export controls, silently omitted unsupported glyphs, and sparse explanatory content. The [baseline audit](text-audit.md) records the inspection and actual baseline checks.

The rebuilt editor adds:

- A compact hero, responsive editor, text-first mobile layout, large preview, collapsible controls, material gallery and dedicated export/project dialogs. All nine requested widths were checked: 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 pixels.
- Six searchable font faces in three families, actual font thumbnails, category filtering, NFC normalization and explicit missing-character errors. Static local TTF/OTF files are inspected and converted in a bounded worker. Font files are limited to 2 MB and 4,096 glyphs; variable fonts and collections are rejected.
- Multiline text, alignment, letter/line spacing, physical font size, extrusion, independent bevel size/thickness/segments and curve resolution. Numeric entries accompany sliders, with visible range errors.
- Sixteen real material presets, front/side colors, hexadecimal input, recent color swatches, metalness, roughness and emissive controls. The original eight finishes remain available. Applying a material preserves the text and geometry.
- Eight lighting presets with ambient/key/fill/rim/environment controls; procedural reflections, optional ground and shadows, grid and transparent preview. No external environment downloads are needed.
- Perspective/orthographic cameras, six named views, fit, zoom, orbit/pan, rotation on three axes, fullscreen, wireframe and reduced-motion-aware autorotation. Orbit controls are explicitly enabled so the canvas does not unexpectedly trap mobile page scrolling.
- Bounded history with 80 retained states, grouped typing/slider gestures, disabled undo/redo states and keyboard shortcuts. Reset asks before replacing unsaved settings. Camera navigation is independent of design history; object rotation is a design parameter.
- Explicit browser save/restore/clear, portable version 2 JSON, legacy migration, imported camera restoration, strict configuration validation, bounded font/project data and useful storage-quota failure messages. Projects are not automatically saved or uploaded.
- PNG, JPEG, WebP, GLB, OBJ, binary STL and project JSON exports. Image exports have independent width/height, presets through 4K, aspect locking, quality, transparency and fit/current-camera framing.
- Physical width/height controls, measured dimensions and mesh diagnostics. Letters remain separate solids. There is no simulated connecting base or claimed Boolean union; the Nameplate Generator is linked for that workflow.

## Rendering and geometry correctness

Geometry generation and topology inspection run in a worker with cancellation, stale-result protection, timeouts and a 300,000-triangle budget. Material, lighting and camera edits do not rebuild geometry. The last valid preview remains visible after a geometry error, with exports disabled until the error is fixed.

The font audit found repeated/collinear contour points that produced degenerate triangles in bundled fonts. Contours and holes are cleaned before extrusion. Tests cover all six faces with representative words, counters and multiline text, bevels on/off, extreme rotations, small dimensions and high detail. Normals are smoothed across appropriate creases without changing mesh topology. Letter advances exclude an unintended trailing spacing gap.

Preview rendering is event-driven. It pauses when offscreen or hidden, except for requested visible animation. The renderer reuses its scene, materials and procedural environment, disposes replaced geometry, and releases controls, observers, textures, shadow maps and the context during teardown. Exporters load on demand. Reflection maps use a bounded 128-pixel cube size; preview quality caps device pixel ratio at 1, 1.5 or 2.

Image capture keeps `preserveDrawingBuffer` disabled, uses a cloned export camera, temporarily resizes the drawing buffer, and restores preview size/state in `finally`. GPU limits and an 8/16-megapixel device budget constrain allocation. Cancellation terminates worker STL work or suppresses an outstanding download; browser image encoding and GLB serialization cannot always be interrupted mid-operation.

## Export verification

| Format | Verification performed | Result and boundary |
|---|---|---|
| PNG | Decode pixels at square, portrait and landscape sizes, including 3840 × 2160; measure alpha bounds | Correct dimensions, nonempty transparent content, no clipping in fitted test cases; viewport restored |
| JPEG | Decode a 2048 × 2048 output and inspect alpha after expansion | Correct dimensions and fully opaque output; background color is used |
| WebP | Decode landscape output and inspect alpha; check returned encoder MIME | Correct dimensions and transparency; quality is browser-encoder dependent |
| GLB | Reopen downloaded binary with GLTFLoader | Geometry and both named materials present; default width approximately 0.21705046 meters |
| OBJ | Parse exported text with OBJLoader and compare triangle count | Geometry and object pose preserved in millimeters; no MTL companion is generated |
| STL | Check binary length/count, reopen with STLLoader, compare dimensions and topology | Default mesh has 10,092 triangles and width approximately 217.05046 mm; GLB/STL dimensions agree after unit conversion |
| JSON | Save, import, restore camera, migrate legacy settings, reject malformed/version-mismatched files | Editable settings and active project assets round-trip; no network storage |

GLB includes material parameters but not the preview's lights/environment/ground. OBJ/STL contain geometry rather than the preview material appearance. STL has no unit metadata; users must choose millimeters in their slicer. Object rotations are included and exported meshes are placed with their minimum Z at zero. Orbiting the camera does not rotate exported geometry.

Binary parsing and topology tests are automated verification, **not an external slicer, Blender review or physical print test**. Self-intersection, Boolean union and minimum stroke/wall-thickness analysis are not implemented. Passing edge checks is not a printability guarantee.

## SEO, content and links

- Exact title: **Free 3D Text Generator – Create 3D Text Online | ThreeMelo**.
- Exact description: **Create 3D text online for free. Customize fonts, colors, depth and metallic effects. Download transparent PNG, GLB or STL files without signing up.**
- One H1: **Free Online 3D Text Generator**. Canonical URL remains `/3d-text-generator/`.
- Static tutorial, material guidance, use cases, export comparison, printing guidance and practical tips: **1,302 words including the FAQ answers**, within the requested 900–1,500-word range. The visible scan counts 1,002 words while FAQ answers are collapsed; those answers remain in the server-rendered HTML.
- Twelve FAQ answers share the same data with FAQPage structured data. WebApplication and breadcrumb schema remain present; there are no invented reviews, ratings or endorsements.
- Actual editor renders illustrate the style gallery, sixteen preset cards, six font previews and the dedicated 1200 × 630 Open Graph/Twitter image. Responsive preset thumbnails avoid downloading unnecessarily large images on smaller cards.
- Six related cards: Logo Generator, Nameplate Generator, Keychain Generator, GLB Viewer, OBJ Viewer and STL Viewer. Those tools link back through the registry. The irrelevant panorama link was removed.
- Post-export recommendations link to the appropriate existing viewer. Files are not silently transferred. All internal page links were checked for HTTP 200 responses.

Bundled font notices are available at `public/text-fonts/LICENSE.txt`. Helvetiker and Optimer carry the embedded MAGENTA notices; Gentilis carries its embedded SIL Open Font License notice. Uploaded fonts remain the user's responsibility to license appropriately. The editor does not imply that loading a font grants redistribution rights.

## Privacy and monetization

Text, fonts, geometry and exports are processed locally. No external request was observed in the denied-consent interaction audit. Downloads use fixed filenames. Existing consent-aware analytics receive safe categorical events for presets, project actions, fullscreen and downloads; text, uploaded filenames and raw errors are not sent. Model-download analytics are not duplicated.

The existing consent, privacy and support surfaces are retained. This route adds no unconfigured ad placeholders, obstructive ad slots or fake advertising claims. This is technical/content preparation, not an assertion of AdSense approval.

## Test evidence

- **1,023 tests passed, zero failed**, including 53 new text-specific tests. The original baseline was 970 passing tests.
- Production static build, lint and all repository type checks pass. Framework notices about the current ESLint integration and host npm configuration are non-fatal.
- The functional browser suite passes in **Chromium and installed Microsoft Edge**: 12 groups each, all seven downloads, nine widths, no uncaught page errors and no automated WCAG violations in dark/light themes.
- The edge-case suite covers image decoding through 4K, oversized-export rejection, camera-only project restoration, invalid fonts/projects, storage quota failure, fullscreen, rapid edits, context loss, no-WebGL startup, FAQ consistency and working links.
- Automated page and export-dialog scans use WCAG 2 A/AA, 2.1 A/AA and 2.2 AA tags. Font controls, native dialogs, Escape/focus restoration, numeric controls and keyboard shortcuts were exercised. This does not replace manual assistive-technology testing.
- An original static CFF OTF fixture and the bundled KenPixel TTF fixture both convert and extrude successfully. Arbitrary third-party font compatibility is not guaranteed.
- Twelve edit cycles retained one canvas. A forced-GC JavaScript heap sample went from 7,850,884 to 7,669,672 bytes. This is a bounded regression sample, not a measurement of GPU memory or proof against every leak.
- Scheduling instrumentation found zero scheduled animation frames while idle, reduced-motion-paused or offscreen, and zero geometry jobs across five material changes. A slider gesture containing pauses undoes in one step.
- The final mobile smoke test verifies decimal dimension inputs, integer-only segment counts, image presets, all 39 image assets, and a deliberately duplicated glyph outline: failed topology blocks STL and displays a warning for GLB. Mobile dark/light WCAG scans also pass with that warning present.

Firefox, Safari, real iOS/Android hardware, screen readers, external modeling applications and physical printers were not functionally tested. Responsive emulation is not a substitute for those environments.

## Performance

Lab host: Windows, Intel Core i7-1255U, 12 logical CPUs, approximately 15.7 GiB RAM. Mobile uses Lighthouse simulated throttling; desktop uses an unthrottled 1440 × 900 Chromium session. These are local laboratory runs, not production field measurements.

| Metric | Mobile before | Mobile final | Desktop before | Desktop final |
|---|---:|---:|---:|---:|
| Lighthouse performance | 81 | **91** | 98 | **90** |
| Largest Contentful Paint | 2.31 s | **1.33 s** | 0.31 s | **0.38 s** |
| Cumulative Layout Shift | 0.017120 | **0** | 0.001838 | **0.001060** |
| Total blocking time | 710 ms | **377 ms** | 135 ms | **253 ms** |
| CPU benchmark index | 3,202.5 | 3,237 | 3,091 | 2,751 |

Final Lighthouse accessibility, best practices and SEO are **100 in both runs**. The requested 90 performance, 2.5-second LCP and 0.1 CLS thresholds were reached in these final lab runs. **Desktop performance regressed from 98 to 90**, and its blocking time increased. The expanded editor/startup cost and slower available host benchmark are both relevant; the result is not presented as an across-the-board speedup. Shared application JavaScript, Three.js initialization and script evaluation remain optimization opportunities.

The final desktop interaction sample recorded 33 Event Timing entries at or above the 16 ms reporting threshold, with a maximum duration of **160 ms**. This is not field INP and does not establish a real-user INP percentile. No field Core Web Vitals or physical-phone performance was collected.

An intermediate pass scored 88 mobile/94 desktop and exposed a hidden mobile heading. That led to smaller reflection maps, responsive thumbnails and an accessible visually hidden editor heading. Intermediate reports are retained separately; the table above uses the final run, without selecting the best score from repeated runs.

The Next build reports route code increasing from **5.78 kB to approximately 18.3 kB**, and initial route JavaScript from **113 kB to 125 kB**. This is the cost of the expanded editor; renderer, worker/font chunks and exporters remain separately loaded. There is no new dependency.

The sixteen small preset images total **67,124 bytes**, compared with **142,018 bytes** for their larger variants. `srcset` selects an appropriate size. The Open Graph image is 1200 × 630 and 117,712 bytes. These figures describe static assets, not the entire transferred page.

Evidence: [final Lighthouse summary](../.audit/text/performance.json), [interaction measurements](../.audit/text/interaction.json), [Chromium checks](../.audit/text/browser.json), [Edge checks](../.audit/text/browser-edge.json), [edge cases and decoded images](../.audit/text/edge-browser.json), [final smoke checks](../.audit/text/final-smoke.json) and [asset dimensions](../.audit/text/assets.json).

## Files and reproducibility

| Area | Files |
|---|---|
| Entry and UI | `components/Editor.jsx`; `components/text/Fields.jsx`, `useWorkspace.js`, `text.css` |
| Rendering and work | `components/text/renderer.js`, `worker.js`; `lib/text/geometry.mjs`, `fonts.mjs`, `model-export.mjs` |
| Data contracts | `lib/text/config.ts`, `project.ts`, `history.ts`, `presets.ts` |
| Route and content | `app/3d-text-generator/page.jsx`; `components/text/Content.jsx`, `Examples.jsx`; `lib/catalog.mjs` |
| Assets | `public/text-presets/`, `public/text-fonts/`, `public/og/3d-text-generator.png` |
| Checks | `tests/text.test.mjs`, `tests/deployment.test.mjs`; `scripts/text-*.mjs`; package scripts |
| Evidence | `.audit/text/`, `.audit/text-*.log`, `docs/text-audit.md`, this report |

The obsolete `components/studio.js` renderer was retired. `lib/settings.mjs` remains for existing compatibility/tests; version 2 migration is handled by the new data layer.

Run `npm test`, `npm run lint`, `npm run typecheck` and `npm run build`. Serve `out` with `node scripts/audit-server.mjs out 4189`, then run `npm run test:text:browser`, `node scripts/text-final-smoke.mjs` or `npm run audit:text:performance`. Scripts accept `CHROME_PATH` where documented in source; the functional suite supports `TEXT_AUDIT_LABEL` for separate browser reports. `scripts/text-assets.mjs` regenerates assets from the actual editor; rebuild afterward to copy them into `out`.

## Remaining limitations and review scores

No complex-script shaping, variable fonts, font collections, emoji rendering, kerning engine, Boolean joining, glass refraction, post-processed bloom, self-intersection solver or physical print certification is claimed. Local project storage is explicit and browser-specific. Camera orbit changes are saved in project files but are not separate undo-history entries. Models depend on the destination renderer for lighting.

These are evidence-based editorial assessments, not standardized measurements or automatic 10/10 awards.

| Category | Score / 10 | Reason it is not 10 |
|---|---:|---|
| UI design | 9.0 | Real responsive/rendered assets; no independent visual/usability study |
| UX | 8.8 | Tested core flows and recovery; complex typography still needs explanatory constraints |
| Functionality | 9.0 | Broad verified editor/export coverage; advanced shaping and Boolean joining excluded |
| Rendering quality | 9.0 | PBR materials, smooth bevels and real reflections; no refraction, bloom or device-wide calibration |
| Technical SEO | 9.5 | Static metadata/schema/links verified; live crawling and indexing not tested |
| On-page SEO | 9.0 | Original guide, examples and twelve FAQs; no ranking or search-demand validation |
| Internal linking | 9.5 | Relevant reciprocal links and working destinations; navigation analytics not available |
| Mobile responsiveness | 8.8 | Nine widths and touch-safe layout; physical iOS/Android testing remains |
| Accessibility | 9.0 | Automated scans, focus and keyboard checks pass; manual assistive-technology review remains |
| Performance | 8.5 | Final 91/90 lab scores; desktop regression and startup blocking remain |
| Export accuracy | 9.0 | Decoded images and reimported geometry/materials/units verified; no external slicer or print test |
| Code quality | 8.6 | Modular typed contracts and regression coverage; UI/controller remains JavaScript and has substantial state |
| AdSense readiness | 8.5 | Content/privacy/support and non-obstructive layout retained; approval and live ad behavior unverified |
| **Overall** | **8.9** | Strong verified local implementation, with the limits above disclosed |

Review images: [desktop](../.audit/text/after-1440.png), [mobile](../.audit/text/after-390.png), [light theme](../.audit/text/after-light.png) and [share image](../public/og/3d-text-generator.png). No claim of universal browser support, guaranteed printability, search ranking or advertising approval is made.
