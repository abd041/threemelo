# STL Viewer initial audit — 2026-12-01

Inspected `app/stl-viewer/page.jsx`, `components/STLViewer.jsx`, `components/stl-engine.js`, shared mesh metrics, converters, analytics, catalog, metadata, sitemap and robots configuration before implementation.

## Baseline evidence

Local Next.js route returned 200. Chromium screenshots at 1920×1080, 1440×900, 1024×768, 768×1024, 430×932, 390×844 and 360×800 are in `.audit/stl/before-*.png`. `.audit/stl/baseline.json` records no horizontal overflow or JavaScript exceptions. Both binary and ASCII 10-unit cube fixtures loaded: 12 triangles, 600 square units, 1,000 cubic units. Live-site fetch was unavailable; local evidence is not a production verification.

## Features preserved

- Local binary/ASCII upload, drag/drop, 50 MiB / one-million-triangle limits.
- Cube and knot samples; solid, wireframe and point rendering; matte, glossy and metallic materials.
- Model/background colors, transparent background, grid and axes.
- Orbit, pan, zoom, six camera directions, fit and fullscreen.
- Uniform scaling, Euler rotation, centering and transformation reset.
- Two-point raycast distance, PNG, binary STL, OBJ and GLB downloads.
- Indexable introduction, instructions, format explanation, FAQ, support address and related tools.
- Consent-gated analytics, canonical trailing slash, indexable registry and sitemap entry.

## Defects and limitations established by source inspection

- Parsing, synchronous topology maps and exporters block the main thread; rendering runs continuously when visible.
- ASCII validation only counts facet markers; strict complete grammar and coordinate magnitude checks are absent.
- No source/display unit controls. Dimensions intentionally ignore rotation; only uniform-scale statistics are supported.
- Measurements are discarded on transformations; no markers, labels or history.
- Exact-coordinate edge check is limited to 100,000 triangles; no boundary/non-manifold/component/orientation breakdown or vertex tolerance.
- Volume combines component signs, risking cancellation; nested and intersecting shells are not assessed.
- No empty state, remove action, orthographic camera, clipping, dimension overlays, overhang analysis, axis scaling, translation, report or ASCII export.
- No worker cancellation, context-loss feedback or dedicated STL end-to-end tests.
- Fixed two-column controls consume significant mobile space before the viewport; statistics sit outside the workspace.
- Existing SEO is short, lacks FAQ/WebPage schema and includes a weakly related panorama link. Breadcrumb schema exists via ToolContext.
- Mesh information accurately disclaims units and printability; preserve those qualifications.

## Upgrade strategy

Isolate new viewer parsing/analysis from shared helpers to protect other tools. Add typed geometry/worker contracts, bounded worker processing, strict parsing, conservative topology-gated volume, explicit unit conversion, and responsive inspection UI. Preserve existing format and display functionality. Validate deterministic geometry, reopened exports, consent/privacy, responsive screenshots, accessibility, SEO, full tests/typecheck/lint and production build. Report unavailable external/device checks honestly.
