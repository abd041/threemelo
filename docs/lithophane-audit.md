# Lithophane baseline audit — 2026-11-30

The current static Next.js page has working flat/curved panels, positive/inverted mapping, a procedural sample, binary/ASCII STL, a simple attenuation canvas and local image decoding. All 904 repository tests pass; production build succeeds. Earlier graph and vase changes are preserved.

## Findings

- Images are immediately reduced to 150 samples on the longest edge. The original raster is discarded, preventing non-destructive crop and higher-quality exports.
- File extension is trusted before decoding; decoded size is checked only after the potentially large allocation. Add signature/header dimension checks before decoding and retain a post-decode limit.
- Height/width defaults do not preserve extreme aspect ratios consistently. There is no explicit lock, fitting policy, crop confirmation, brightness/contrast/gamma pipeline, or EXIF test.
- Mesh generation, unindexed normal calculation and STL serialization are synchronous and coupled to WebGL. Camera refits on every edit; rendering uses a continuous animation loop.
- The generator has eight unit tests, but the live export does not run a full topology check. Only flat/curved shapes exist. Old curved width correctly describes the rear-surface arc length and must retain that meaning.
- Backlighting is approximate exponential attenuation. Keep that honest model and connect preview/export to the same processed luminance/thickness values.
- No photo samples, resolution controls, integrated frames, model dimensions/validation panel, settings sharing, or settings-only persistence exist.
- Existing page has a short article/five FAQs; expand original static content and schema with actual capabilities. Preserve the trailing-slash canonical, sitemap, analytics/consent and advertising infrastructure.

## Implementation sequence

1. Bounded image-header validation, EXIF-aware decoding, pure image transforms and strict settings serialization. Persist settings only, never photographs or filenames.
2. Indexed geometry with shared seams, connected frames and distinct flat, curved, cylindrical, circular, heart and night-light constructions. Publish a shape only after real closure/winding/volume tests.
3. Memory-bounded typed-array validation and serialization in cancellable workers. Separate interactive, settled-preview and final export sampling; disclose skipped self-intersection checks.
4. Responsive studio, non-destructive crop editor, processed-image/3D/illuminated modes, meaningful measurements, local samples and robust error recovery.
5. Static educational content, actual-model social artwork, accurate metadata/schema and relevant reciprocal links.
6. Independent export readers, synthetic-image/shape stress tests, upload/privacy checks, responsive/keyboard/axe tests and reproducible before/after measurements. No automatic deployment.

Baseline evidence is in `.audit/lithophane/`: nine viewport captures, actual binary/ASCII exports and accessibility report. Build/test/lint/type logs use `.audit/lithophane-baseline-*`. Lab performance results are not field Core Web Vitals. Scores supplied in the brief are editorial starting assessments, not independently measured baseline scores.
