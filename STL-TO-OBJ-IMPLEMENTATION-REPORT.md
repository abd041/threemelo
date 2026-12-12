# ThreeMelo STL to OBJ implementation report

12 December 2026 · Local changes only

## Executive summary

The existing /stl-to-obj/ page now supports inspection, configuration, verification and local download of individual models and batches. A new visitor can try a sample or select files and convert with unchanged coordinates. Advanced controls are optional. The route remains a static export. No API, account, database, upload service or model persistence was introduced. All changes are uncommitted.

## Architecture and workflow

1. The server page uses pageMetadata, ToolContext, RelatedTools and a server-rendered guide. The existing component entry point now loads a strictly typed studio. Route-specific styles inherit ThreeMelo theme tokens. Narrow layouts move the viewport ahead of settings. Status announcements, native form controls, focus styles, textual geometry comparisons and reduced-motion rules complement the canvas.
2. The studio accepts local files and multiple drops. A lazy import generates an ASCII cube or binary sphere, cylinder, torus, extruded bracket or torus knot from Three.js primitives. No downloaded model assets or licensing dependency are required. Entries retain their source File, lightweight previews and completed Blob. Shared settings can be overridden per file. Edits invalidate affected downloads.
3. The typed protocol schedules one worker at a time. A task reads the File directly, checks size and extension, parses bytes, inspects, converts and verifies as requested. Progress describes actual stages. A failed row leaves subsequent files available. Cancellation terminates the worker and invalidates its generation. Timeouts, message failures and unmounts release the active task. Preview buffers transfer ownership. Output is returned as a local Blob.
4. Binary detection checks the little-endian count against 84 + 50 × triangles, including headers starting with “solid”. ASCII uses a strict two-pass scanner, multiple solid blocks, finite decimal and exponent forms, and explicit rejection of nonzero coordinates that would parse as zero. Coordinates stay in Float64 through verification. The default path bypasses unnecessary geometry copies. A compatibility export keeps the existing convertSTL API.
5. Basic settings expose preservation, exact reuse and opt-in proximity welding. Advanced options include file and object names, comments, source and target units, scale, up-axis conversion, additional rotations in Z then Y then X order, center or selected-axis ground placement, normals and auto or 3/4/5/6/8 decimal precision. Presets apply actual settings. Preservation is the default. Recommended applies exact sharing and flat normals. Optimized uses exact sharing and omits comments. Blender converts Y-up to Z-up with exact sharing and flat normals.
6. Exact merging uses coordinate keys. Tolerance welding searches neighboring spatial cells and checks Euclidean distance in output coordinates. Flat normals come from cross products. Compatible source directions are rotated and normalized. Undefined or inconsistent normals fall back to valid face directions where possible. Smooth normals sum area-weighted cross products at matching coordinates. Degenerate faces stay in the mesh, with warnings and omitted undefined normals. Crease-angle splitting is outside this implementation.
7. The writer builds blocks of OBJ text and emits sanitized object/group names, smoothing state, vertices, optional normals and one-based triangular faces. A separate two-pass reader without STL or writer imports validates the emitted subset and reconstructs ordered corners for measurements and preview. It rejects invalid numeric records, references, normal lengths and count discrepancies. The reported comparison is against the configured model. Default and exact modes at auto precision require equality of every corner. If rounding or welding is selected, the displacement bound is welding radius plus √3 × 0.5 × 10⁻ᵈ for d active decimal places, plus magnitude-scaled floating-point slack. Newly degenerate or reversed triangles trigger warnings.
8. Bounds, compensated surface area, degeneracy and facet-normal issues accompany input inspection. The existing OBJ edge diagnostic now accepts double precision. Volume is a qualified estimate withheld unless exact-coordinate edge checks find a single consistently wound closed component without duplicates or degeneracy. No check for self-intersections or hidden cavities is claimed. Reports separate input diagnostics, configured validation and stored vertex counts from expanded triangle corners.
9. A lazy preview reuses the STL viewer engine. An opt-in camera callback, overlay, per-mesh bounds and shading support side-by-side comparison. Display coordinates are rebased before conversion to Float32. Original and configured previews precede rounding and welding. The converted tab is reconstructed from the serialized OBJ. The preview supports perspective, orthographic, seven views, zoom, fit, grid, axes, bounds, color, fullscreen, keyboard and touch. Graphics failures leave the conversion interface usable.
10. Individual OBJ, local JSON report and ZIP downloads use expiring object URLs. The existing ZIP store writer runs in a worker with sanitized case-insensitive unique names and ZIP32 capacity checks. Only successful results enter the ZIP. The ordinary OBJ Viewer link requires opening the downloaded file, avoiding retained cross-page model data. Download analytics retain the site's allowlisted tool and format events. Local reports deliberately include the source filename, so review them before sharing.

## Resource boundaries and dependencies

The existing ceilings are 52,428,800 bytes and 1,000,000 triangles per file. The parser checks coordinate magnitude up to 10¹⁰⁰ and rejects unsafe numerical ranges. Combined scale must be positive and at most 1,000,000. Full topology runs automatically through 10,000 triangles and on request through 100,000. Smooth normals, tolerance welding and simultaneous comparison also stop at 100,000. Preview sampling caps display at 50,000 faces, while the writer and reader check every face. A worker task times out at 120 seconds. Many completed files still retain their Blobs until cleared. Text assembly and independent reopening increase memory use. There is no automatic mesh repair, generated UV data, fabricated materials or CAD reconstruction.

No package or lockfile changes. The existing TypeScript, Three.js, Node test runner, Playwright, axe, Lighthouse and ZIP utilities were reused. Matching Firefox and WebKit binaries were downloaded to the local Playwright cache for verification. The ephemeral formatter did not become a project dependency. Existing analytics and sitewide styles have no content changes.

## Changed project files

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

Local audit evidence is listed separately in the [artifact inventory](.audit/stl-to-obj/inventory.txt). Build caches, the exported out directory and machine-local QA outputs are separate from the implementation. No staging, commit, push or deployment was performed.

## UI evidence

| State | Desktop | Mobile |
|---|---|---|
| Before | [1440 px](.audit/stl-to-obj/baseline-1440.png) | [390 px](.audit/stl-to-obj/baseline-390.png) |
| Updated dark | [1440 px](.audit/stl-to-obj/updated-dark-1440.png) | [390 px](.audit/stl-to-obj/updated-dark-390.png) |
| Updated light | [1440 px](.audit/stl-to-obj/updated-light-1440.png) | [390 px](.audit/stl-to-obj/updated-light-390.png) |

[Empty studio](.audit/stl-to-obj/updated-empty-desktop.png) · [Comparison](.audit/stl-to-obj/updated-comparison.png) · [Dense model](.audit/stl-to-obj/updated-million.png) · [WebGL fallback](.audit/stl-to-obj/updated-webgl-fallback.png)

See the [test results](STL-TO-OBJ-TEST-REPORT.md), [SEO findings](STL-TO-OBJ-SEO-AUDIT.md) and [release assessment](STL-TO-OBJ-FINAL-AUDIT.md).
