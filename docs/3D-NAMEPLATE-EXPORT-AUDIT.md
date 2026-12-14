# Export audit

## Formats

| Format | Implementation | Verification |
|---|---|---|
| Binary STL | Shared binary writer; actual Boolean union for combined geometry; millimeter coordinates | Independent STL parse, exact position round-trip, byte count and topology |
| Parts ZIP | One validated STL per base/text/logo/stand body, common assembly origin; assembly README | Unzip, expected entries, individual STL coordinate equality |
| 3MF | ZIP content types, relationships, core XML; explicit millimeters; indexed object meshes; base-material colors; identity component transforms and one assembly build item | XML/package assertions and independent ThreeMFLoader round-trip |
| GLB | glTF 2.0 binary; mesh/material per body; explicit .001 scale for meters; no preview helpers | Header/accessors and independent GLTFLoader dimensions, counts and colors |
| PNG | Actual rendered model, 1024/1920/2560 width, viewport aspect, optional alpha; helpers omitted | Browser download, PNG header and decoded alpha checks in browser report |
| JSON | Validated v1 configuration with local font data and sanitized SVG source | Strict round-trip, malformed/version/size rejection; browser save/import/restore |

The independent browser parser run (`.audit/nameplate/roundtrip/report.json`) passes all eight combinations of raised, engraved, flush and separate-insert geometry with 3MF and GLB. Model dimensions agree within 0.001 mm after unit conversion, and body counts, triangles and colors match. See `scripts/nameplate-export-roundtrip.mjs` for reproducibility. The writer does not reuse either independent loader.

Schema references consulted: [3MF Consortium specification](https://3mf.io/spec/) and [Khronos glTF 2.0 specification](https://github.com/KhronosGroup/glTF/blob/main/specification/2.0/Specification.adoc). A loader round-trip is evidence of interoperability, not full formal XSD/glTF-validator conformance or universal slicer compatibility.

## Error behavior

Critical geometry failure blocks all print-file formats. Export uses the worker revision that generated the displayed valid model. A failure produces a message and no success download. Filenames are sanitized; URLs are revoked after use. All exports remain local. Binary STL has no unit metadata, so the interface explicitly instructs millimeter import. ZIP body coordinates remain in assembly orientation; individual printing needs arranging and grounding in a slicer.

3MF contains standard color references, not Bambu/Prusa/Orca proprietary print profiles, AMS assignments, printer settings or layer toolpaths. GLB is for visual interchange; PNG is not a geometric measurement.

## Slicer and physical verification

Bambu Studio, PrusaSlicer, CuraEngine and OrcaSlicer were not found as available commands in this environment. Their real import/slicing behavior is **UNVERIFIED**. No files were sent to external services for validation. Physical printing, insert/slot fit, supports and color-material mapping remain **UNVERIFIED** until tested on actual hardware/software.
