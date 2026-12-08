# Print-cost fixtures

These small synthetic fixtures are authored for this repository. They are parser examples, not printable toolpaths. Numeric values are deliberately chosen for assertions; no third-party model or full G-code file is redistributed.

Verified syntax sources (read 2026-12-07):

- PrusaSlicer grams and normal-mode time: https://github.com/prusa3d/PrusaSlicer/issues/7708
- Cura seconds and meter metadata: https://github.com/Ultimaker/CuraEngine/issues/632 and https://github.com/Ultimaker/CuraEngine/issues/559
- Orca normal/silent and model/total-time comments: https://github.com/SoftFever/OrcaSlicer/blob/main/src/libslic3r/GCode/GCodeProcessor.cpp (`process_placeholders`, `process_used_filament`).
- Bambu Studio colon-delimited per-filament weight/length and model/total-time comments: https://github.com/bambulab/BambuStudio/blob/master/src/libslic3r/GCode/GCodeProcessor.cpp (`format_filament_used_info`, `process_placeholders`).

The geometry fixture builder constructs a 10-unit cube in ASCII and binary STL. Invalid, truncated, non-finite and degenerate cases are generated in tests. Source code comments are checked for syntax only; these fixtures are not full compatibility certification for every slicer version or exporter setting. Unsupported binary formats fail explicitly.
