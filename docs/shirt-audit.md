# T-shirt studio repository audit

Date: December 2, 2026. Scope: `/t-shirt-mockup-generator/`.

## Existing architecture and behavior

- Next.js 15 App Router, React 19, Three.js 0.180; npm and the existing package lock.
- Static export and trailing-slash routes in `next.config.mjs`; no server API is needed for this tool.
- Shared metadata and sitemap derive from `lib/seo.mjs` and `lib/catalog.mjs`.
- Shared header, footer, theme tokens, organization schema and consent-aware analytics belong to the existing site shell.
- The original editor dynamically loaded Three.js, supported PNG/JPEG/WebP artwork, front/back scale and position, shirt/background colors, camera presets, rotation, shadows and PNG/GLB downloads.
- Its model was an extruded silhouette. Artwork occupied separate flat planes. Rendering ran continuously while onscreen. The original PNG export followed the visible canvas aspect ratio.
- The page had four FAQ items and brief explanatory content. Existing mug, bottle and box pages already linked back to the T-shirt page.
- The repository already had Playwright, axe, Lighthouse, TypeScript, static-server scripts and unit tests. Existing tests include source-level invariants for metadata and download tracking.

## Implementation decisions

1. Preserve the static architecture, route, global shell, consent and analytics. Add no runtime dependency or API.
2. Use original procedural geometry instead of downloading a model with unknown redistribution rights. Ship three complete crew-neck proportions; omit unsupported garment types.
3. Bake each artwork layer into its own garment texture. Apply rotation-aware bounds before rendering, so the printed image cannot extend beyond the chest region.
4. Use strict TypeScript for project state, validation, image handling, storage and the React controls. Retain the repository's JavaScript Three.js engine convention and test geometry separately.
5. Keep the renderer on demand, cap DPR, precompile shaders asynchronously, release resources, and avoid full-resolution blank artwork textures.
6. Render PNG exports at the requested dimensions and use the existing Three.js GLTF exporter for textured GLB. Reuse the MIT-licensed fflate module already bundled with Three.js for ZIPs.
7. Save artwork in IndexedDB or downloadable project JSON. Use localStorage only for the small custom color palette. Keep bounded, grouped undo history in memory.
8. Keep supporting content and FAQs in static HTML. Generate gallery and social images from actual editor exports.

## Verification approach

Unit tests cover project validation, placement bounds, image dimensions and finite indexed UV geometry. Browser tests exercise real files, inspect PNG pixels and dimensions, unzip batches, inspect GLB structures, and reimport GLB through the separate model-viewer workflow. Responsive tests cover all ten requested widths. Accessibility checks include both themes and native-dialog keyboard behavior.

Before and after screenshots, export artifacts, browser reports, command logs and Lighthouse data are stored under `.audit/shirt/`. Browser binaries used for QA live under ignored `.audit/browsers/` and are not deployed.
