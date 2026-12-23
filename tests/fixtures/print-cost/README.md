# Print-cost fixtures

These small synthetic fixtures are authored for this repository. They are specification-derived parser test fixtures, not printable toolpaths or files exported directly by desktop slicer binaries. Numeric values are deliberately chosen for assertions; no third-party model or full G-code archive is redistributed.

Verified syntax & specification sources (checked 2026-12-23):

- **PrusaSlicer text G-code** grams and normal-mode time: https://github.com/prusa3d/PrusaSlicer/issues/7708
- **Prusa libbgcode v1** binary container header (`GCDE`), block types (`0–5`), compression enums (`0–3`), block parameter widths, INI metadata encoding, and block IEEE CRC32 checksums: https://github.com/prusa3d/libbgcode/blob/main/doc/specifications.md
- **Cura** seconds (`;TIME:`) and meter metadata (`;Filament used:`): https://github.com/Ultimaker/CuraEngine/issues/632 and https://github.com/Ultimaker/CuraEngine/issues/559
- **OrcaSlicer** normal/silent and model/total-time comments + `Metadata/slice_info.config` XML: https://github.com/SoftFever/OrcaSlicer/blob/main/src/libslic3r/GCode/GCodeProcessor.cpp
- **Bambu Studio** colon-delimited per-filament weight/length, model/total-time comments, and `Metadata/slice_info.config` XML: https://github.com/bambulab/BambuStudio/blob/main/src/libslic3r/GCode/GCodeProcessor.cpp

The geometry fixture builder constructs a 10-unit cube in ASCII and binary STL. BGCODE, sliced 3MF, unsliced 3MF, ZIP-bomb, forged-size, duplicate-entry, XXE, and malformed test buffers are constructed programmatically in `tests/print-cost-parser.test.mjs`. Source specifications are verified for syntax and structural compliance; these synthetic fixtures do not replace end-to-end compatibility testing across every desktop slicer release or custom export profile.
