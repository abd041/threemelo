# Mug studio audit and implementation plan

Baseline inspected December 5, 2026, in `D:/Abdullah/SAAS/threemelo`. The originally open MiniPaperLab workspace is a different application. No changes to that application's source are part of this upgrade.

The existing ThreeMelo page is a static Next.js 15.5.29 route, not the Next.js 16 application in the original working directory. Its installed package does not ship `dist/docs`. The available local App Router metadata and lazy-loading guides were read before implementation; version-specific build behavior is verified against ThreeMelo's installed package.

## Existing behavior preserved

- Local PNG/JPEG/WebP artwork, four original proportion families, glossy/matte finishes, independent interior color, wrap angle and offset, shadows, transparency, automatic rotation, six camera angles, PNG and GLB downloads.
- Static export, trailing slash, canonical origin, shared header/footer, theme, favorite controls, consent/GTM, publication registry and sitemap mechanism.
- Six original mug unit tests passed before changes.

## Findings

- Every color/finish/artwork adjustment rebuilt geometry; artwork was a separate floating cylinder with stretched UVs.
- A fixed-width 290px sidebar exposed all controls; the viewport lacked explicit touch/keyboard alternatives, fullscreen, zoom buttons and active-camera feedback.
- Only one artwork slot; no fit, scale, vertical position, separate back image or preview of the unwrapped design.
- Four presets only changed cylinder dimensions; no taper, wall control or independently configurable handle/rim.
- Continuous requestAnimationFrame polling even when idle; no context-loss UI; exporter imported eagerly.
- Export followed the viewport aspect ratio, with no format/ratio controls or multi-angle option.
- Basic MIME/decoded-size checks but no header validation before decode.
- Four FAQs, short educational content, incomplete social/FAQ metadata. Reciprocal links from neighboring mockup tools already exist.

## Execution order

1. Typed, bounded configuration/history and safe serialization; dimension-aware shell, rim and handle geometry.
2. Reuse the existing header-validated local image loader; compose placement onto a continuous mug texture, with front/back/wrap controls.
3. On-demand renderer, local environment, context loss handling and isolated high-resolution exports; lazy GLB and ZIP.
4. Scoped responsive UI, keyboard controls, accessible fields, sample art, save/share and errors.
5. Static educational content/FAQ/schema, canonical social image and verified internal links.
6. Unit tests, typecheck, lint, production build, browser workflows, export decoding/GLB re-import, responsive screenshots, accessibility and lab performance. Report actual results and outstanding limitations; no commit or deployment.

## Scope choices

SVG upload is deliberately not advertised: the three existing raster formats receive header checks and bounded rasterization. Wooden scenes, video export, custom background uploads and manufacturer templates are not implemented. Stoneware is described as a roughness approximation. Undo stores settings only, not large uploaded images. Full wrap uses the front artwork. Uploaded artwork is never placed in URLs, browser persistence or analytics.
