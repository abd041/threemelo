# Universal 3D Model Viewer delivery

Implemented locally on the existing `/3d-model-viewer/` route. No commit, push, registration or deployment was performed.

## Delivered behavior

- Three-panel studio with collapsible sidebars, mobile tabs, two themes, clear loading/error states, help dialog, keyboard shortcuts and keyboard-accessible form controls.
- Local STL, OBJ/MTL, GLB, GLTF/BIN and FBX imports; five procedural samples, including original UV artwork and an animated rotor. Local Draco, Meshopt and KTX2 loading paths.
- Orbit/pan/zoom, seven standard views, synchronized clickable orientation cube, perspective/orthographic projection, fit/reset, auto-rotation and fullscreen.
- Original, solid, wireframe, solid plus wireframe, normals, matcap, X-ray and static-pose points modes. Original/flat/recomputed smooth normals; color, roughness, metalness, opacity, lighting, backgrounds, grid, axes, bounds, ground and shadows.
- Stored-vertex/triangle/object/mesh/material/texture/animation statistics and transformed world bounds. On-demand worker analysis for surface area, qualified volume and topology diagnostics.
- Up to 20 two-point world-space measurements with endpoints, labels, copy/delete and explicit unit conversion. Independent X/Y/Z section planes with position and inversion.
- Bounded expandable hierarchy; canvas and list selection; highlight, hide, isolate, show all and fit selection. Transform scale/rotation/translation with bounded undo/redo.
- Supported clip playback, pause, stop, looping, speed and scrubbing, including tested skeletal and morph animation paths. Measurements clear when the pose changes.
- PNG with independent dimensions and alpha; STL/OBJ at the current pose; GLB with original supported materials/textures and optional animation. Visibility, transforms and source-unit assumptions are explicit.
- Updated title, description, canonical, social metadata, actual-model 1200×630 preview, roughly 1,250 words of server-rendered guidance, 14 visible/schema FAQs, WebApplication/WebPage/Breadcrumb schema, relevant tool links and reverse links.

## Files and architecture

`components/model-viewer/Studio.tsx` owns the UI and interaction state. `engine.ts` owns camera/rendering, presentation overrides, selection, measurement, animation, worker dispatch and export. `load.ts` owns local resource resolution and lazy loaders. `analysis-worker.ts` isolates numerical analysis. `Content.tsx` remains server rendered; `studio.css` is scoped to this workspace.

`lib/model-viewer/` holds configuration, unit/history logic, validators, scene utilities and analysis aggregation. It reuses the existing tested STL parser and geometry analysis. `public/decoders/` contains the locally hosted upstream decoder files and licenses. No new runtime package was added.

The GLB, GLTF, FBX and OBJ pages only gained contextual links. The existing contextual link in the STL guide was preserved. Their existing renderer behavior is unchanged. Related-tool cards retain the shared six-card contract. Consent-aware download tracking passes filenames only to the existing sanitizer; model content and measurements are not sent as analytics payloads.

## Validation evidence

The reproducible scripts and JSON/screenshot artifacts are under `scripts/viewer-*.mjs`, `tests/model-viewer.test.mjs` and `.audit/viewer/`.

- Numerical tests: indexed/nonindexed cube counts, exact cube area/volume, nonuniformly scaled and rotated prisms, large coordinate offsets, open/degenerate/overlapping meshes, visible-only aggregation, unit conversion, transform history and UV-preserving pose baking.
- Actual file imports: binary STL, OBJ, GLB, GLTF plus BIN, ASCII FBX and binary FBX with compressed arrays.
- Extension fixtures: real Draco and Meshopt compressed geometry; an uncompressed RGBA KTX2 through the KTX2 loader. This does **not** claim that every Basis GPU transcode target was tested.
- Textures: OBJ/MTL/PNG, GLTF/BIN/PNG, preserved GLB texture after export/import. A PNG captured before display-mode changes is byte-identical to the PNG after returning to Original.
- Animation: rotor clip and animated GLB round trip; skinned and morph glTF clips render different poses and retain clips through GLB export/import.
- Interaction: display/shading modes, camera views, projections, several measurements, transform history, three clipping planes, hierarchy selection/isolation/restoration and PNG/model downloads.
- Failure handling: malformed JSON/OBJ, remote references, missing buffers, oversized decoded textures and stale import suppression. Context-loss injection followed by a fresh sample produces one working canvas.
- Resource behavior: no draw calls while idle; auto-rotation produces draws; scrolling the preview offscreen stops rendering. Decoder workers, analysis workers, object URLs, imported resources and graphics resources are disposed on their applicable lifecycle paths.
- Responsive widths: 320, 375, 390, 430, 768, 1024, 1440 and 1920, with no page-level horizontal overflow. Axe checks cover both workspace themes.

## Limits to communicate accurately

- Maximum selection: 50 MiB / 52,428,800 bytes and 256 files; one model root. Duplicate basenames are rejected. Model caps: one million triangles, three million stored vertices, 2,500 meshes and 10,000 objects. Texture caps: 32 megapixels each, 64 megapixels combined, 16,384 pixels per edge. Declared geometry/FBX decoded-array budgets are bounded separately.
- PNG: 64–4096 pixels per edge, at most eight megapixels. High resolutions and large scenes still depend on browser/GPU memory.
- Triangle meshes only. Unsupported required glTF extensions, GPU instances, lines, point-cloud primitives and CAD solids require conversion. The points display mode is a static-pose inspection view.
- Source-unit assumptions are necessary for physical interpretation of STL, OBJ and FBX. FBX unit metadata is not silently applied. STL/OBJ exports remain numeric model coordinates; GLB converts the selected assumption to meters.
- Bounds refresh on scene/transform changes and when animation is paused or scrubbed. The camera refits when the viewport changes size, including when a mobile tab becomes visible. They are not recomputed over every animated vertex each frame.
- Geometry analysis is snapshot-based. Topology checking is capped at 100,000 triangles per mesh. Multiple shells within one mesh, nonclosed/inconsistent topology, degeneracy and overlapping mesh bounds can make volume unavailable. Self-intersections are not detected; overlapping bounds are deliberately conservative.
- PNG retains enabled helper lines and annotations. Transparent PNG hides the ground plane and background. Geometry exports ignore clipping and presentation helpers.
- OBJ output is geometry-only: no companion MTL or texture package. GLB preserves supported original data but cannot promise lossless conversion of arbitrary source materials, FBX constraints or extension combinations.
- KTX2 fixture coverage proves the loader path, not the full matrix of Basis compression modes and mobile GPU formats. Real animated FBX authoring variants remain a compatibility limitation; animation fixtures currently cover glTF/GLB skeletal, morph and object tracks.
- Desktop Chromium/Edge and emulated touch results are lab coverage. Physical iOS/Android devices and desktop Safari require separate hardware verification. Do not present an untested browser as passing.

## Verification commands

```text
npm run fixtures:viewer
npm run typecheck
npm run lint
npm test
npm run build
node scripts/audit-server.mjs out 4197
npm run test:viewer:browser
node scripts/viewer-browser-support.mjs
node scripts/viewer-stress.mjs
npm run audit:viewer:performance
```

Run the server in a separate terminal. Browser scripts use `VIEWER_URL` to override the local origin. Set `VIEWER_EDGE=1` for the main browser script to use installed Microsoft Edge. The default Chromium executable path reflects this Windows workspace; use `CHROME_PATH` where supported or adjust the local browser path on another machine. Fixture generation uses the already-installed `meshoptimizer` transitive development dependency; the application itself dynamically imports the decoder packaged with Three.js.

## Final verification — 2026-12-05

- **1,092 repository tests passed**, zero failures. Type checks and lint passed. Next.js production build generated **41 static outputs**. The existing warning about the Next.js ESLint plugin remains nonblocking; no unrelated lint configuration was changed.
- **Chromium 148 and Microsoft Edge:** complete workflow scripts pass, including five formats, measurements, transform history, animation, exports and re-imports, malformed-input recovery, all eight responsive widths, and internal links returning HTTP 200. Axe reports zero violations in both settled workspace themes. Theme transitions are allowed to finish before contrast measurement.
- **Touch emulation:** one-finger orbit updates the orientation cube, two-finger pinch/pan completes, and the mobile inspector returns the reference cube's 8,000-unit³ volume. The initial hidden-viewport camera-fit issue found during QA was corrected and retested.
- **Animation completion:** Points mode pauses playback and disables Play; a non-looping clip returns the button to Play when it ends, and Play restarts the clip. These behaviors have dedicated browser assertions.
- **Measurement check:** orthographic surface picking returned **3.983719 units**, versus an expected **3.983716857 units** from the known cube and camera projection.
- **Larger model:** a **149,000-triangle / 7,450,084-byte STL** imported cold in **560 ms** and analyzed in **337 ms** in the local Chromium run. The interface correctly withheld volume because the topology budget was exceeded. A selection of 50 MiB plus one byte was rejected, with recovery verified. Fullscreen entered and exited successfully.
- **Safari/WebKit:** unverified. The Playwright version expects a WebKit runtime that is not installed. Firefox and physical mobile devices were not available. These are coverage gaps, not passing results.

### Production Lighthouse comparison

The final figures below are medians of three runs per mode, against the same local gzip server and production export. Every final run scored **100 / 100 / 100 / 100** for performance / accessibility / best practices / SEO. These are lab results, not public deployment or real-user measurements.

| Measurement | Before | After |
| --- | ---: | ---: |
| Mobile performance | 98 | 100 |
| Mobile LCP | 1,267 ms | 1,058 ms |
| Mobile TBT | 159 ms | 74 ms |
| Mobile CLS | 0 | 0.020 |
| Desktop performance | 100 | 100 |
| Desktop LCP | 357 ms | 436 ms |
| Desktop TBT | 13 ms | 0 ms |
| Desktop CLS | 0.0010 | 0.0010 |

Desktop LCP varied with the local host and did not improve in this final sample; it remained below half a second. The larger feature set is not presented as improving every metric.

| Initial JavaScript measurement | Before | After |
| --- | ---: | ---: |
| Requests observed by mobile Lighthouse | 17 | 7 |
| Transferred script bytes | 366,410 | 129,823 |
| Decoded script bytes | 1,316,849 | 433,940 |
| Gzip sum of scripts referenced in HTML, including legacy fallback | 163,040 | 167,852 |
| Raw server-rendered HTML bytes | 42,403 | 76,095 |

Observed initial JavaScript transfer fell **64.6%** because the renderer/loaders are no longer requested before a file or sample is opened. The UI bundle itself grew slightly to support the new controls. This distinction matters: the optimization is deferred work, not a claim that every asset became smaller. The build reports approximately **119 kB First Load JS**, with the universal route itself at **12.1 kB**. Raw evidence is in `.audit/viewer/final-*.json`; screenshots include `empty-desktop.png`, `textured-desktop.png`, `workspace-390.png`, `workspace-1440.png` and `touch-inspector.png`.

## Review assessment

These are engineering review judgments, not certifications or promises of rankings:

| Area | Before | After | Evidence / remaining boundary |
| --- | ---: | ---: | --- |
| Interface and workflow | 6/10 | 9.5/10 | Responsive inspection workspace, two themes, accessible controls, samples and clear exports; physical-device review remains outstanding. |
| Inspection functionality | 5.5/10 | 9.3/10 | Hierarchy, multiple measurements, clipping, transforms, projections and animations; no permanent cuts, snapping or geodesics. |
| Numerical integrity | 6/10 | 9/10 | Known geometry and world-transform tests; conservative volume withholding; self-intersections are not solved. |
| Format compatibility | 6/10 | 9/10 | Five formats, textures, tested compression paths, skin/morph/object animation and round trips; arbitrary FBX and GPU combinations remain limited. |
| Performance and resource handling | 6.5/10 | 9.5/10 | Lazy loaders, idle/offscreen rendering checks, local decoder disposal and measured payload reduction; low-memory hardware still needs device testing. |
| Accessibility | 7/10 | 9/10 | Zero automated violations in both themes, focus-return checks and keyboard/touch paths; no claim of a complete assistive-technology certification. |
| Search and supporting content | 6.5/10 | 9.5/10 | Useful server-rendered guide, comparison, FAQs/schema, metadata, original social preview and verified internal links. |

The implementation addresses the requested upgrade without claiming universal 10/10 compatibility. The remaining limits are documented in the interface and above.
