# Geometry audit

## Implemented construction

The old plate/stand/TextGeometry triangle concatenation is removed. Manifold cross-sections resolve font outlines and SVG fill holes, then extrude, union, subtract and intersect solids. Twelve shapes have different contours. Circle uses width as diameter. Rounded plate radius is constrained by its extents. Text-contour uses offset lettering plus a physical connecting bar and rejects residual disconnection.

Three independently configured text lines use actual outline bounds, kerning, spacing, rotation, alignment and aspect-preserving scaling. Fixed layout blocks overflow. Auto-fit intersects text with the inset plate minus hole/logo exclusion regions. Fit-to-plate uses shape allowances and rejects incompatible manually positioned content. Glyph coverage is checked before meshing; complex shaping is explicitly unsupported.

Raised/outlined letters are unioned with the plate for combined STL. Engraving and through-cuts subtract actual solids. Flush inlay cavities exactly match their bodies; separate-insert cavities expand by user clearance. Two through-holes support countersinks; rear magnet pockets preserve at least 0.6 mm material. Integrated feet are unioned; detachable feet subtract a slot that includes border thickness and clearance. Desk modes use real transformed solids. Plate taper is a swept proportional upper-edge taper; it is not represented as a constant-width chamfer on curved shapes.

## Validation and tolerances

- Reject non-finite input, invalid dimensions, empty content and unsupported glyphs.
- Manifold construction status checked before extracting Float32 mesh coordinates.
- Independent edge topology in export coordinates: boundary/non-manifold/inconsistent edges, degeneracy, duplicate faces, dimensions, connected components and positive signed volume.
- Shared mesh analyzer welds rounded coordinate cells at maximum extent × 1e-7. This is quantization, not Euclidean-radius welding.
- Maximum 95,000 triangles per validated body and combined mesh. Font outline commands and SVG sampled points are bounded.
- Material intersections are measured with Boolean intersection. Allowed numerical overlap tolerance is max(1e-5 mm³, nominal plate volume × 1e-8), recorded with the result. Tiny residual intersection volumes below this threshold are numerical tolerance, not an intentional material overlap.
- Single-piece modes must be one component. Insert and detachable modes retain separate physical components. Cut-through glyph islands block export with a repair suggestion.
- Finite positive closed geometry is required for print-format export. Validation runs again before serialization. Changed settings invalidate export immediately and require the matching worker revision.

Self-intersection safety relies on solid construction; there is no independent exhaustive triangle-pair test. Closed topology alone does not prove manufacturing success. Quantization can conservatively reject very fine details, including some outline/font combinations. These cases remain blocked rather than exporting an unchecked mesh.

## Automated evidence

`tests/nameplate-studio.test.mjs`: 135 tests pass in the isolated geometry run (40,947 ms on this machine). All 32 templates, all 32 font sample fixtures, all 32 icons, all 12 shapes, all six lettering modes and nine mounting modes are covered. Tests include accented names, long text, glyph holes, unsupported scripts/glyphs, three lines, countersinks, SVG holes, malformed input and damaged topology.

`tests/nameplate-advanced.test.mjs`: six additional tests pass, including taper volume change, taper with cutouts/borders, min/max dimensions, manual overflow, fit-to-plate, custom TTF and actual CFF/OTF parsing, malformed font rejection, and an analytical 100 mm³ engraved SVG subtraction. Exact full-suite results are recorded in the final audit.

## Remaining manufacturing limits

No physical print, load, tipping, adhesive or magnet-retention test has been performed. Minimum stroke warnings use erosion and visible-height heuristics rather than complete local thickness sampling. Overhang/stability warnings are qualitative; center of mass is not independently computed. Separate text inserts can include loose dots and letters. Arbitrary letter beveling is deferred because it can collapse counters or intersect narrow strokes. No automatic stencil bridges are added; detached islands instead block export.
