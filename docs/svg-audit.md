# SVG to STL audit and implementation decisions

Scope: `D:/Abdullah/SAAS/threemelo`, `/svg-to-stl/`. The separate MiniPaperLab working directory is not the target application. Existing uncommitted mug improvements are preserved.

## Baseline

The original JSX workspace supports a 500 KB SVG upload, a sample tag, longest-side sizing, thickness, three curve resolutions, orbit/fit/wireframe and Binary/ASCII STL. The Three.js engine parses and extrudes on the main thread and continuously renders while visible. Export depends on a working WebGL renderer. Filled paths are extruded separately, so overlapping objects retain internal walls. There is no mesh topology analysis. SVG validation uses regular expressions and rejects a broad group of unsupported features.

The route already has a canonical, WebApplication JSON-LD, shared tool actions, six FAQs and related tool links. The registry and sitemap already include the canonical URL. The existing STL Viewer supplies reusable typed geometry diagnostics and STL serialization.

Baseline typecheck, lint, 1,105 tests and production build passed. Evidence is in `.audit/svg/before-*.log`. The first Lighthouse run overlapped with baseline validation and is retained separately as `before-performance-concurrent.json`. The repeat without that workload measured mobile Performance 74 / desktop 98; mobile LCP 3.173 s and TBT 760.8 ms. Accessibility, Best Practices and SEO were 100 on both profiles. These are local laboratory measurements, not field data.

## Implementation order

1. Bound and sanitize untrusted SVG; reject executable content, entities and external resources. Preserve the 500 KB input limit.
2. Resolve path fill rules and planar unions, extrude in millimeters, and check mesh topology. Verify analytical volumes and STL round trips.
3. Move parsing, unions, extrusion, diagnostics and serialization into a cancellable worker with a 15-second deadline.
4. Build the responsive input/settings/diagnostics/export workspace and a separately loaded, optional WebGL viewer.
5. Add static supporting content, matching FAQ schema, original samples and actual-geometry social assets.
6. Exercise production browser workflows, accessibility, layouts, security failures, resource handling, internal links and performance.

## Architecture and tolerances

`lib/svg/sanitize.ts` parses XML with xmldom inside the worker, then reconstructs a strict allowlist of SVG elements/attributes. The uploaded markup never enters the page DOM. The 2D preview is a data-URL image of the sanitized result. Three.js SVGLoader parses paths and group transforms from this allowlisted document.

Clipper resolves each path using its actual nonzero/evenodd rule, then unions the resulting filled regions when merge mode is on. Polygon coordinates are quantized to 0.00001 mm. SVG Y coordinates are flipped to a conventional Cartesian artwork plane before extrusion. Actual post-union mesh bounds are normalized to the requested width/height; Z-up or Y-up is a proper rotation. STL stores these coordinates without unit metadata.

Three.js ExtrudeGeometry triangulates the resolved polygon shapes and holes. Zero-area triangles are removed. Earcut can bridge collinear holes using an edge spanning other side-wall vertices; `topology.ts` splits unmatched edges at existing vertices without changing outline or area. This repair has bounded passes and candidate comparisons. It does not move vertices or pretend to repair arbitrary invalid geometry.

Shared STL analysis uses native-coordinate rounded cells at maximum extent × 1e-7 mm. Duplicate faces use the same quantization. Edge conformity uses a 1e-6 mm distance tolerance. Volume is an estimate for closed, planar-resolved extrusions; unmerged overlapping objects do not receive a volume estimate. General 3D self-intersection and real-world manufacturability are not certified.

Limits: 500,000 UTF-8 input bytes; 500 elements; 32 nested levels; 12,000 path segments; source numeric magnitude 1,000,000; transformed coordinate magnitude 1 billion; 24,000 sampled points; 95,000 triangles; two million edge-conformity comparisons; 15 seconds per worker job. Width/height range 0.5–300 mm, thickness 0.5–50 mm. Generated meshes stay below the shared analyzer's 100,000-triangle topology limit.

## Deliberate limitations

Live text and strokes require conversion to filled outlines. Raster images, filters, masks, clipping, paint servers, stylesheets and nested SVG viewports are unsupported. Unsafe references and active content are rejected; omitted unsupported elements or styles are reported. Root viewBox and absolute units are supported; percentage/context-dependent CSS dimensions are rejected. Bevels are not offered for arbitrary narrow contours. Cross-tool use is explicit download/upload; no silent file transfer or persistent storage was added. Preview colors do not enter STL.

The actual ThreeMelo package is Next.js 15.5.29; its installed package has no `dist/docs` directory. Relevant client-boundary, lazy-loading and metadata guidance was read from the available Next.js docs in the supplied workspace. No Next.js version upgrade is included.
