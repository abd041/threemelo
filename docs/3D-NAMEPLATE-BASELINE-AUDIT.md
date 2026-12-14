# Nameplate baseline — 2026-12-13

## Verified source implementation

Next.js 15 App Router, React 19, Three.js 0.180, static export with trailing slashes. The canonical is produced by `lib/seo.mjs`; registry and sitemap include `/3d-nameplate-generator/`. Page content and JSON-LD are server rendered. Social preview exists. Related keychain, text, STL viewer, volume and cost tools exist; the keychain page already links back.

`components/NameplateEditor.jsx` holds unversioned React state. No persistence/history/project import. Three numeric ranges and plate/stand settings, three lazy Three typeface fonts, one 24-character ASCII line, three size/color presets. `components/nameplate-engine.js` creates a box plate, intersecting box stand and TextGeometry. Text fits a rectangle by actual bounds; no unsupported glyph check beyond input regex. Camera resets on every edit. A perpetual animation loop renders while visible. Renderer DPR capped at two; basic geometry/material cleanup exists. Preview generation is debounced 120ms but runs on the main thread. No workers or final geometry cache.

STLExporter serializes three overlapping meshes, not a union. GLB exports millimeter coordinates as if meters. PNG is 1920px wide at viewport aspect ratio. No topology validation, independent export tests, or export progress beyond a busy button. The page honestly warns of overlaps but contains a broken sentence about dimensions/lettering diameter. No 3MF, separate-part ZIP, templates, logos, engraving, printing assistant or project management. Six utility assertions test ranges and rectangle layout only.

Shared foundations inspected: SVG sanitizer (XML-only, resource/script rejection, nesting/point limits), Clipper planar union, STL topology/volume analyzer, font coverage checks and local text project schema, analytics consent, catalog/SEO utilities, audit server, Playwright, axe and Lighthouse scripts. Existing dependencies alone cannot robustly union arbitrary plate/stand/letter solids. Existing global controls are basic; new styles must be scoped to avoid regressions. Existing lint does not parse TypeScript; strict `tsc` is the TS gate.

## Baseline checks

- `npm test`: PASS, 1,351 tests, 39,361.7612 ms. `.audit/nameplate-baseline-tests.log`.
- `npm run typecheck`: PASS. `.audit/nameplate-baseline-types.log`.
- `npm run lint`: PASS. `.audit/nameplate-baseline-lint.log`.
- `npm run build`: PASS (compiler phase 10.0s; this is not whole build time). `.audit/nameplate-baseline-build.log`.
- Baseline Lighthouse: three runs per device against production static export, results in `.audit/nameplate/baseline/`; measured separately from field CWV. No field INP available.
- Browser/memory/physical print/slicer compatibility: not established by these checks.

## Public competitor observations

Reviewed 2026-12-13. Descriptions below are public page claims, not independent mesh or usability testing.

| Source | Observed functionality | Evidence limit |
|---|---|---|
| [PrintPal](https://printpal.io/tools/name-plate-generator) | Nine fonts, four plate shapes, mounting holes, borders, dimensions, STL and separate parts; inlay description | No export validation performed |
| [NameSTL](https://www.namestl.com/) | Eighteen fonts, standing/cake/circle styles, paid downloads advertised | No account, purchase or export testing |
| [NameplateGenerator.com](https://nameplategenerator.com/) | Page inaccessible in research tool | UNVERIFIED |
| [MakerWorld reference](https://polyzon.org/en/model/makerworld/mw-2665761) | Indexed description: two text lines, engraved text, integrated angled foot | Secondary index; original and geometry UNVERIFIED |
| Thingiverse / Printables | Search did not return reliable directly inspected matching listings | UNVERIFIED; no assets copied |

No superiority conclusion follows from this comparison.

## Geometry decision and sequence

Use Apache-2.0 Manifold WASM, pinned locally, with closed 2D cross-sections extruded before Boolean operations. [Upstream](https://manifoldcad.org/docs/jsapi/) prioritizes manifold output and supports browser WASM. Keep independent Float32 topology checks because STL drops indexed topology. Existing Clipper only solves planar Boolean operations; triangle concatenation cannot remove internal walls; a floating-point mesh CSG alternative would need additional robustness work. Measure actual asset sizes and generation timing rather than quote upstream speed claims. Bound input, cache and triangles; delete WASM objects deterministically.

Sequence: strict schema and geometry/validation tests; fonts/logos/shapes/lettering/mounts; worker and exports with round trips; project/history/templates; accessible responsive studio; truthful content and crawlable links; browser/regression/performance checks and release evidence. Reliability takes priority over unsafe advanced options; any unimplemented mandatory features must appear in the final audit and prevent an unconditional PASS.
