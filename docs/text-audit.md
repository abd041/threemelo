# 3D Text Generator baseline audit — 2026-11-30

Route: `/3d-text-generator/`. Existing implementation: `components/Editor.jsx`, `components/studio.js`, `lib/settings.mjs`. No repository AGENTS.md was found. Preserve the completed graph, vase and lithophane work.

Baseline: 970 tests pass; lint, type checking and production build succeed. Actual browser checks covered all six fonts, eight sliders, three alignments, three colors, transparency, autorotation, eight presets, undo/redo, fit, local save/load, JSON round trip and PNG/JPEG/GLB/OBJ/STL downloads. Nine screenshots at 320/375/390/430/768/1024/1280/1440/1920 have no horizontal overflow. Automated WCAG scans found no violations. Evidence is in `.audit/text/`; logs use `.audit/text-baseline-*`.

## Existing strengths

- Frontend-only Three.js, local bundled font imports, cached font promises and real glyph extrusion.
- Front/side PBR materials, procedural RoomEnvironment/PMREM reflections, ACES tone mapping and correct output color space.
- Multiline alignment/spacing, camera orbit/pan/zoom, local project saving and five working export formats.
- Image export already keeps `preserveDrawingBuffer` disabled and restores draw-buffer size after capture.
- Canonical route, sitemap, consent-aware download analytics and shared related tools exist.

## Observed gaps

- Every keystroke/slider event enters history; toolbar disabled states do not reflect history availability. No shortcut handling or reset confirmation.
- Project import normalizes invalid/missing values into defaults instead of validating schema/version; unknown fields are silently ignored. No clear saved-project action.
- Geometry updates run on the main thread, rebuild per glyph and refit the camera even after a user orbits. A continuous loop runs while visible even when idle.
- Font coverage differs by face. Missing glyphs are skipped, which can lose text content. No visual picker, reliable upload validation or clear per-font coverage guidance.
- Bevel thickness is silently clamped; geometric self-intersection/manifold status is not evaluated. No physical unit convention or dimensions are shown.
- Image export only offers width and inherits viewport aspect ratio. No independent height, aspect lock, WebP, encoding quality, capability budget or format-specific help.
- Model exporters are loaded with the renderer. OBJ has no MTL companion; environment lighting is not included in GLB. These differences are not explained.
- No context-loss recovery, scene/camera tools, line-height control, meaningful mesh stats or actual-render preset thumbnails.
- Intro/content are short, five FAQs, no dedicated tutorial/examples/export comparison. One panorama link is weakly related.

## Implementation plan

1. Strict typed versioned settings/project validation and migration of the existing settings schema; bounded history with committed gestures.
2. Preserve Three.js outline/extrusion primitives, font imports, PBR material model and RoomEnvironment. Extract worker geometry/layout and meaningful topology diagnostics; retain letters as separate solids rather than pretend to union a base.
3. Modular renderer with on-demand drawing, camera preservation, named views/projection, quality modes, lighting/shadows, context recovery and lazy exporters.
4. Responsive typography workspace with accessible numeric/color controls, visual fonts/materials, project dialogs, shortcuts and physically measured text.
5. Reliable image/model/project exports, original actual-render thumbnails/social art, static guide/schema and relevant verified links.
6. Unit/geometry/export tests, independent re-imports, privacy/keyboard/browser/responsive checks and measured performance. No automatic deployment.

Printing and custom fonts will be presented with actual validation limits; no guarantee of complex-script shaping, Boolean union, self-intersection detection or physical print success will be made.
