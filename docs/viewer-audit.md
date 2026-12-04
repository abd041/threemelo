# Universal 3D Model Viewer audit

Scope: `/3d-model-viewer/`. Local repository implementation; no deployment, commit or push. Existing Book Cover Studio work remains intact.

## Starting point

The universal route used `GLBViewer.jsx` and `glb-engine.js`, shared with the GLB, GLTF and FBX pages. The previous implementation could open five formats, show basic statistics, take one two-point measurement, and download PNG/STL/OBJ/GLB. Its renderer ran continuously, presentation modes modified imported materials, and its statistics did not provide a dependable world-space inspection workflow. The static glTF validation intentionally excluded skins, morph targets and compressed assets. The universal route had four FAQs and limited supporting content.

The format-specific components and parsers were retained. Replacing their shared renderer would have changed several other tools' contracts. The universal route now imports a separate client workspace with a lazy renderer and format loaders.

## Baseline evidence

Captured against the preceding production export, served locally with gzip, in Chromium 148:

| Mode | Performance | Accessibility | Best practices | SEO | LCP | TBT |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Simulated mobile | 98 | 100 | 100 | 100 | 1,267 ms | 159 ms |
| Desktop, unthrottled | 100 | 100 | 100 | 100 | 357 ms | 13 ms |

Raw reports, settings and initial script sizes are in `.audit/viewer/baseline-*.json`. These are local lab measurements, not public-site field data. The starting page already had high Lighthouse scores; the upgrade primarily addresses functionality, geometry correctness, interaction quality and resource lifetime.

## Design and implementation decisions

- Keep the public route and canonical URL. Add one universal inspection workspace, with controls, a central viewport and an inspector. At narrower widths, expose three workspace tabs. Use existing site fonts and a scoped lavender/slate palette with light and dark variants.
- Start with useful server-rendered content and an empty preview. Load Three.js only after a file or sample is chosen. Load each parser, exporter and optional decoder as needed.
- Preserve original geometry and materials separately from temporary display overrides. Export source materials, and bake current world-space vertices for static geometry exports.
- Use explicit source-unit assumptions. glTF starts in meters; STL, OBJ and FBX start in raw model units. Display conversion does not silently rescale geometry.
- Analyze visible geometry in a worker on request. Withhold volume when topology or overlapping bounds prevent a qualified estimate; never imply print certification.
- Use local decoder assets, bounded scene/file/texture budgets, strict relative resource paths and stale-load cancellation. No uploaded asset URL can request an arbitrary remote server.
- Preserve dedicated format viewers. Add contextual links to the universal route and six relevant registry cards while retaining the registry's existing six-card limit and logo reciprocity.

## Boundaries

This is a triangle-mesh inspection tool, not a CAD kernel, mesh repair tool or boolean cutter. Section planes are visual only. A closed topology result does not exclude self-intersections. Surface picks are not vertex snapping or geodesic measurements. Format conversion is not lossless. FBX-specific constraints and proprietary material behavior are outside the supported contract.
