# OBJ to STL repository audit

Audit date: 2026-12-08. The initial working tree was clean. Git required a command-scoped `safe.directory` because the workspace belongs to another Windows SID; no global configuration was changed.

## Before implementation

- `app/obj-to-stl/page.jsx`: static route, one H1, self-canonical and WebApplication schema; four short FAQs and basic related links. No explicit Twitter card. Shared ToolContext supplies breadcrumbs and tool-library actions.
- `components/OBJConverter.jsx`: upload, binary/ASCII selection, scale, download and a worker. No preview, sample, cancellation, units, filename editor or mesh diagnostics. File validation used extension and a 50 × 1024² byte limit.
- `lib/obj-to-stl.mjs`: convex-only triangle fan; concave polygons rejected; float32 rounding happened before polygon validation. Supplied normals ignored. Binary structure was broadly correct. Seven focused tests covered the basic converter.
- `components/obj-converter-worker.js`: one-shot conversion; file reading happened on the main thread. No typed protocol, progress, stale-response guard or cancellation UI.
- `components/stl/engine.js`: reusable Three.js viewer, on-demand rendering, OrbitControls, keyboard rotation/zoom, resize handling, context-loss notices and GPU disposal. Reused without modifying its behavior for other tools.
- `lib/stl/geometry.ts`: shared metrics and normal computation reused. Its optional topology uses quantized welding and a coordinate restriction; the new converter instead performs a documented, exact-coordinate edge analysis, avoiding unintended tolerance welding. The shared exporter does not reject all float32 collapses, so it was not used for this stricter export path.
- `OBJViewer`, `STLViewer`, `GLBConverter` and `STLConverter` have distinct existing flows. None offers an in-memory model handoff protocol applicable to this route. The printing-cost fragment transfer carries estimates, not model geometry. No persistent file storage was introduced.
- `RelatedTools`, `lib/catalog.mjs` and `/tools/#file-converters` provide existing navigation. OBJ Viewer, STL Viewer, STL to OBJ, GLB to STL, universal Model Viewer and the directory already link back. No redundant reciprocal edits were needed.
- `app/studio.css` provides light/dark theme variables, local fonts and focus styles. New styles are scoped to `.oc` and `.oc-page`; global components and ad placements are unchanged.
- `lib/analytics.mjs` and `SiteAnalytics.jsx` already gate analytics by consent, whitelist event properties and strip filenames from the shared download tracker. New custom event names use the same gate and only predefined detail categories. Existing vendor/configuration is unchanged.
- `lib/seo.mjs`, `robots.js`, `sitemap.js` and static export supply normalized canonical URLs, indexable routes and sitemap inclusion. `next.config.mjs` retains static export and trailing slashes. The existing route social image is reused.
- Tests use Node's test runner, TypeScript compilation, ESLint, Playwright, axe and Lighthouse. All required tooling was already installed; no dependencies were added.

## Baseline evidence

The production baseline build passed before source changes. Three mobile and three desktop Lighthouse runs were captured against the gzipped local production export, with default simulated mobile throttling and provided desktop throttling. Raw and consolidated results are in `.audit/obj/`. Initial live-site retrieval with the available web tool failed; this is not evidence about the production site's HTTP status.

## Engineering decisions

The input byte limit remains 50 MiB, displayed as the existing 50 MB label with its exact byte count. Additional safety budgets are one million input vertices, one million exported triangles, 1,024 references per face, 25 million cumulative squared face references, 128 KiB per physical record, a conservative 384 MiB working-memory estimate and 128 MiB estimated output. Device memory can impose lower limits.

Predicates run in normalized face coordinates. Polygon plane tolerance is 1e-7 of face extent; 2D orientation tolerance is 1e-12; summed triangulated signed area must match within max(1, normalized twice-area) × 1e-9. Non-adjacent boundary segment intersections are rejected before ear clipping. Unsupported free-form geometry, ambiguous polygons and non-unit homogeneous weights fail explicitly. Line continuation extensions are explicitly unsupported. Texture/normal references are syntax-checked but their indices are intentionally not dereferenced; only vertex references determine the exported surface, and ignored attributes produce a warning.

Input coordinates are retained as float64 until applying the single combined scale. Both formats then use the same validated float32 coordinates. A collapsed triangle or overflow blocks export. Normals are calculated from the exported coordinates. Export does not decimate or repair surfaces. Repeated adjacent and collinear polygon boundary points can be omitted with warnings because they do not add surface area.

Diagnostics match exactly equal exported float32 coordinates, with zero welding tolerance. Edge counts, winding conflicts, duplicate triangles and components sharing edges are supported through 100,000 triangles. No closed/printable claim is derived from these checks. Shared relative-area metrics also flag very thin triangles separately from rejected zero-area triangles.

Preview retains every triangle through 200,000 triangles. It uniformly recenters and normalizes coordinates for GPU stability, without altering the downloadable coordinates. Above this cutoff, textual statistics and full export remain available. Rendering is imported only after a suitable model is inspected. Replacing/removing a model disposes the existing renderer and resources.

Each inspection/conversion runs in a fresh worker. This intentionally reparses the selected File when geometry settings change (250 ms debounce) instead of keeping duplicate persistent arrays or an intricate worker cache. Typed job IDs, worker identity checks, termination, a two-minute watchdog and timeout cleanup protect cancellation/reset/replacement. Progress is stage-based and indeterminate except measured record/output loops. This trades repeated work for predictable lifecycle and bounded retention.

Blob download URLs survive for 30 seconds, then are revoked; unmount also cleans them up. Geometry-setting changes clear downloads. Filename edits rename the existing artifact without recomputing geometry. Other tools require selecting the downloaded file; no automatic file transfer is implied.

Batch/ZIP, axis transforms, automatic repairs, bounding-box overlays and before/after comparison are deferred. Single-model correctness and predictable memory use take priority. External rich-result validation and physical-device testing cannot be inferred from local browser checks.
