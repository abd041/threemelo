# Vase studio baseline audit — 2026-11-29

Inspected the existing page, editor, renderer, vase generator, mesh metrics, tests, registry, shared tokens, navigation, SEO, sitemap/robots, consent analytics and inert advertising component before implementation. The completed graph-calculator changes remain in this working tree and must be preserved.

## Findings and priorities

1. Preserve the four working profile families and binary/ASCII STL. Existing indexed conceptual ring construction becomes nonindexed triangles; baseline tests validate closure and analytic cylinder volume.
2. Correct exports to Z-up with the base at zero. Current output is Y-up and instructs users to rotate it manually.
3. Separate generation/validation from rendering. Current synchronous updates rebuild geometry and reset the camera on every parameter edit; rendering schedules continuous frames. Export currently depends on WebGL.
4. Retain the honest radial-thickness description. Do not claim constant normal thickness or successful physical prints. Add a separate closed solid envelope for slicer spiral mode, not a mislabeled hollow mesh.
5. Expand validation beyond the current edge check: signed volume, finite data, valid indices, duplicate faces, disconnected components and actual dimensions. General self-intersection checking must be explicitly reported as unperformed unless implemented.
6. Replace abrupt numeric validation with editable drafts, synchronized sliders and commit boundaries. Add distinct presets, safe profile editing, patterns, history, local named saves, versioned sharing/import and printer-bound checks.
7. Keep the viewport primary on mobile; provide native keyboard alternatives to profile dragging and numerical alternatives to the canvas. Add WebGL recovery without blocking geometry export.
8. Preserve existing static Next export, canonical trailing slash, sitemap inclusion and robots. Expand the short content/FAQ and replace outdated Y-up and no-spiral guidance. Use actual generated assets, no stock vase images.
9. Improve related links toward inspecting, pricing and slicing exported models. The actual printing category is `/tools/#3d-printing`, not an invented category route. Preserve existing incoming links.
10. Preserve consent-gated analytics and advertising. No new tracking container, affiliate IDs or advertisements are needed.

## Verification baseline

- `npm test`: 408 passed, including the earlier graph upgrade.
- `npm run lint` and `npm run typecheck`: passed.
- Production build and route size: `.audit/vase-baseline-build.log`.
- Eight requested viewport screenshots, real binary/ASCII downloads and observed dimensions: `.audit/vase/before-*` and `baseline-browser.json`.
- Mobile and desktop Lighthouse reports: `.audit/vase/before-lighthouse-*.json`. These are lab measurements, not field Core Web Vitals.
- Public URL access failed through web tooling; local status checks must not be described as deployed-domain verification.

## Dependency-aware implementation plan

1. Strict typed configuration, bounded shape functions, non-overshooting interpolation, radial cross-sections and two topology constructions.
2. Pure indexed mesh validation, volume/capacity, printer warnings and deterministic randomized stress tests.
3. Worker generation, export-quality validation, STL/3MF/OBJ and project serialization, independent export readers.
4. On-demand Z-up Three.js preview and professional responsive editor, numeric/profile controls, history/save/share.
5. Generated preset/social assets, static educational content, accurate metadata/schema and relevant links.
6. Browser/keyboard/resize/fallback/export verification, before/after performance measurements and honest weighted delivery report. No automatic deployment.
