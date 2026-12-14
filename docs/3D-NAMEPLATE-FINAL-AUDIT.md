# ThreeMelo nameplate release audit

Audit dates: 2026-12-13–14. Local working-tree change only. **No commit, push or deployment.**

## Verdict

**CONDITIONAL PASS — Core functionality works, but documented non-critical limitations and external verification remain.**

This is not a 10/10 verdict and not a claim that every item in the original aspirational specification is implemented. The final mobile performance median misses the requested target. Physical printing, real slicer behavior and some advanced typography/manufacturing features remain outside the verified result. The existing canonical and frontend-only architecture are preserved.

## Before and after

| Area | Before | Implemented and tested |
|---|---|---|
| Geometry | Overlapping boxes and text shells | Boolean solids, subtraction, material intersections, independent export-coordinate topology checks |
| Typography | One ASCII line, three fonts | Three independent lines, 32 licensed fonts, category/search previews, local TTF/OTF, glyph rejection, spacing/rotation/alignment/fitting |
| Shapes and styles | Rectangle, raised text | 12 contours, six lettering styles, border, plate taper, cutouts and matched inlay/insert cavities |
| Mounting | Fixed rear foot | Flat, freestanding, angled, pedestal, detachable, wall, screw, magnetic and adhesive modes with applicable controls |
| Artwork/templates | No artwork; three size/color presets | Sanitized local SVG, 32 original symbols, 32 fully editable validated templates and real render thumbnails |
| Projects | Ephemeral state | Debounced undo/redo, local autosave/recovery, strict v1 JSON, replacement confirmation, local favorites |
| Exports | Unmerged STL, incorrectly scaled GLB, PNG | Validated combined STL, aligned parts ZIP, standard 3MF, meter-scaled GLB, configurable/transparent PNG, JSON |
| Print information | Nominal dimensions | Actual bounds, volume, topology, build-volume fit, explicit heuristics and approximate material/cost estimates |
| UX | Basic controls; camera reset on edits | Responsive studio, demand-rendered camera views, inspector, accessible native controls and dialogs |
| Content | Short generic guide | Server-rendered practical guides, real examples, FAQ/schema, format/dimension tables and contextual links |

## Release gates and evidence

| Gate | Result | Evidence |
|---|---|---|
| Production static build | PASS | `.audit/nameplate-final-build.log` |
| Full type checking | PASS | `.audit/nameplate-verified-types.log`, exit 0 |
| Existing lint | PASS | `.audit/nameplate-verified-lint.log`, exit 0; repository lint covers JS/JSX, strict tsc covers TS |
| Full existing + new test suite | PASS | **1,492 / 1,492**, 32,831 ms; `.audit/nameplate-verified-tests.log` |
| New geometry/export tests | PASS | **141** tests across two new suites, including malformed/damaged meshes and numeric assertions |
| Default templates/fonts/icons/shapes | PASS | 32 templates, 32 font fixtures, 32 symbols, 12 shapes; all tested |
| Independent export round trips | PASS | STL parser plus eight 3MF/GLB loader combinations; `.audit/nameplate/roundtrip/report.json` |
| Real browser downloads | PASS | STL, ZIP, 3MF, GLB and PNG; PNG width and decoded transparent pixel verified |
| Project/file/error resilience | PASS | Local font, safe/unsafe SVG, save/import/restore, corrupt/blocked storage, WebGL fallback and stale-export cancellation; edge report |
| Mobile interactions | PASS within tested scope | Edits/camera controls at 320/375/390/768/1024/1440/1920; no page overflow |
| Automated accessibility | PASS within tested scope | Axe reports zero applicable violations in dark/light; native dialog Escape/focus restoration tested |
| Chromium | PASS | Complete workflow in browser report |
| WebKit | PASS within tested scope | Generation, edit, preview |
| Firefox | PASS within tested scope | Generation, edit, preview, STL download outside restricted process sandbox; initial sandbox crash retained |
| Canonical/schema/sitemap/internal links | PASS locally | Exact canonical/title, parseable JSON-LD, sitemap entry and linked routes return 200 |
| Font/icon licensing | PASS attribution review | Original notices retained for all 32 fonts; provenance manifest; original icon paths |
| Dependency advisory check | PASS at audit time | npm audit: zero after compatible existing-toolchain patches; `.audit/nameplate-dependency-final.json` |
| Lighthouse median targets | DOCUMENTED DEVIATION | Final mobile 83, below 90 target; desktop 100. Accessibility, Best Practices and SEO 100 on both; LCP 1,203 / 432 ms. All earlier runs retained |
| Real slicer imports/toolpaths | UNVERIFIED | Bambu Studio, PrusaSlicer, Cura, OrcaSlicer not available for direct testing |
| Physical printing, fit and stability | UNVERIFIED | No hardware test evidence |
| Real-user INP/CWV | UNVERIFIED | No field data |
| Exhaustive manual assistive-technology coverage | UNVERIFIED | Automated axe and scoped keyboard tests do not certify WCAG compliance |

No known critical geometry or mobile defect was observed in the supported, tested workflows. Unsupported combinations are blocked explicitly rather than labeled print-ready. This statement is bounded by the test coverage above; it is not a manufacturing certification.

## Deferred or limited functionality

- Arbitrary glyph beveling and editable variable-font weight axes. Fonts use their supplied instance; plate edge taper is implemented and honestly labeled.
- Automatic stencil bridges. Detached cut-through islands instead block export with an explanation.
- Exact local wall/stroke thickness, exhaustive independent triangle self-intersection checks, quantified center-of-mass stability and calibrated overhang analysis. Current checks separate exact topology from heuristics.
- CAD-style on-model selection/dragging and dimension arrows. Numeric positioning, box bounds and camera controls are available.
- Dedicated print-orientation controls. Geometry exports follow the displayed Z-up assembly; arrange/reorient parts in the slicer.
- Named manufacturer printer presets, precise slicing/time estimates and proprietary slicer profiles. Generic/custom bed sizes and explicitly approximate material estimates are provided.
- Complex-script shaping and raster vectorization. Pre-shaped filled SVG is the supported alternative.
- Automatic file handoff between tools. The interface gives a manual download/open workflow without server storage.

These are visible limits, not hidden placeholder controls. No competitor superiority claim is made. See the baseline comparison for source observations and inaccessible references.

## Evidence-based scoring

Scores are review judgments against the requested scope, not fabricated measurements. Each deduction corresponds to the limits above.

| Category | Weight | Score /10 | Evidence and deductions |
|---|---:|---:|---|
| Functionality | 40% | 8.7 | Real solids/validation, all default assets, six export paths, local state and independent parsers; deduct for manufacturing verification, glyph bevel/weight axes and orientation limitations |
| UI/UX | 25% | 8.4 | Working responsive controls, real model previews, seven interaction widths, zero automated a11y violations; deduct for the mobile performance shortfall, limited manual AT/device coverage and advanced on-model editing |
| SEO | 25% | 9.4 | Accurate metadata, server content/schema, practical examples, canonical/sitemap checks, Lighthouse SEO 100; live post-deployment/indexing effects unverified |
| Internal linking | 10% | 9.0 | Valid contextual links, reciprocal existing links, new SVG workflow link and manual post-export journey; automatic handoff deferred |
| **Weighted total** | **100%** | **8.83** | **Conditional release candidate; not 10/10** |

## Reproduction and supporting documents

Use `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`. Serve `out` on port 4211 with the audit server, then run `npm run test:nameplate:browser`, `npm run test:nameplate:exports` and `npm run audit:nameplate:performance`. The scripts’ browser executable paths reflect this Windows environment and should be configured for another machine. Firefox’s separate script documents the environment-specific rerun.

- [Baseline audit](3D-NAMEPLATE-BASELINE-AUDIT.md)
- [Architecture](3D-NAMEPLATE-ARCHITECTURE.md)
- [Geometry audit](3D-NAMEPLATE-GEOMETRY-AUDIT.md)
- [Export audit](3D-NAMEPLATE-EXPORT-AUDIT.md)
- [UI/UX audit](3D-NAMEPLATE-UI-UX-AUDIT.md)
- [SEO audit](3D-NAMEPLATE-SEO-AUDIT.md)
- [Performance audit](3D-NAMEPLATE-PERFORMANCE-AUDIT.md)

The new runtime dependencies are pinned Manifold 4.0.0 (Apache-2.0) and OpenType.js 2.0.2 (MIT); development types are @types/opentype.js 1.3.10. Original font notices, asset provenance and file hashes remain available. No unrelated tool implementation was rewritten.

The dependency check found four advisories in existing cross-spawn/minimatch/PostCSS/Next dependency paths. Compatible updates and a PostCSS 8.5.35 override cleared them without upgrading Next.js 15. Examples of the reviewed upstream fixes: [cross-spawn Windows command handling](https://github.com/advisories/GHSA-w3gc-668g-rf8f), [PostCSS source-map loading](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp). A zero-advisory registry response is time-specific, not a guarantee against unknown vulnerabilities.
