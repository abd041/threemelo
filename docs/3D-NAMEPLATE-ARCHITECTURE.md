# Nameplate studio architecture

## Boundaries

- App Router server page retains `/3d-nameplate-generator/`, static export, shared navigation/consent and server-rendered content/JSON-LD.
- `components/NameplateStudio.tsx`: strict typed controls, three lines, history (40 snapshots), local autosave, versioned project import/export, local uploads, template confirmation, progress/status, export requests. No user-content network endpoint.
- `lib/nameplate/config.ts`: allowlisted v1 schema, numeric and complexity limits, local font payload checks, sanitized file stems. Earlier tool had no saved project format to migrate.
- `components/nameplate-worker.ts`: expensive geometry, topology and file export; only the newest request may update the UI. Keeps one generated model; exports require its exact revision. The UI debounces 300ms. Worker timeout exposes failure and retry; dispose terminates the worker.
- `lib/nameplate/geometry.ts`: lazy Manifold 4.0.0 initialization; cross-sections, text fitting, solid construction, separate material bodies and checks. WASM objects are owned per generation and deleted in `finally`.
- `lib/nameplate/fonts.ts`: OpenType outline parsing, kerning, explicit glyph coverage, unsupported-script rejection, six parsed-font cache entries. Thirty-two self-hosted fonts are lazy-loaded. Uploaded TTF/OTF stays local and can be embedded in the project.
- SVG handling reuses the existing XML sanitizer and Three SVGLoader; fills and holes resolve into cross-sections. Original icon paths are in `icons.ts`.
- `validation.ts`: independent Float32 export-coordinate diagnostics using the shared STL analyzer, duplicate faces and signed volume.
- `export.ts`: binary STL, parts ZIP, standard 3MF core package and GLB 2.0. PNG uses the preview renderer; project JSON uses the schema.
- `nameplate-preview.ts`: lazy Three renderer, Z-up OrbitControls, perspective/orthographic cameras, demand rendering, pixel ratio cap 1.5, accurate bounds, grid/bed, visibility, PNG and cleanup. Camera position persists on edits.

## Coordinates and materials

Geometry is generated in millimeters with plate face in XY, thickness along +Z. Desk assemblies rotate the plate about its lower edge and connect it to a footprint on Z=0. STL and 3MF preserve the shown assembly coordinates. GLB applies an explicit .001 node scale for meters. Separate parts must be arranged/ground in a slicer when printed individually.

Raised letters touch the base on the shared face. A Boolean union is used for combined STL; material bodies are checked for volumetric overlap. Engraving subtracts solids. Flush inlays have matched cavities; insert cavities expand by the requested clearance. Detached islands block cut-through export. Separate inserts/stands are intentionally allowed multiple components.

## Persistence, privacy and dependencies

Local storage key `threemelo-nameplate-v1`, with a separate favorites key. Corrupt, inaccessible or full storage produces a message and leaves downloadable JSON available. Local fonts are limited to three at 2 MB each; JSON imports to 9 MB; SVG uploads to 200 KB. Uploaded data never enters markup through innerHTML. SVG is sanitized before use and again in geometry generation.

New runtime dependencies: `manifold-3d` 4.0.0 (Apache-2.0) and `opentype.js` 2.0.2 (MIT). New development dependency: `@types/opentype.js`. Existing Three bundled fflate handles ZIP, avoiding another runtime dependency. The native Manifold JS module and WASM are self-hosted under `/wasm/`; serve WASM with `application/wasm`. Native module loading avoids bundling its Node-only branch into a browser worker. Package lock records exact versions.

Every bundled font has its original license in `public/fonts/nameplate/*-LICENSE.txt`, with provenance in `font-manifest.json`. Ubuntu uses its font license; the other bundled families have their supplied OFL notices. Original icons and template configurations are project-authored. Template thumbnails are renders of generated geometry, not external assets.

Release dependency review also patched existing build dependencies: cross-spawn and minimatch within their installed major ranges, plus a PostCSS 8.5.35 override for Next 15's pinned older copy. Next remains 15.5.29. The registry audit reported four advisories before and zero after; see `.audit/nameplate-dependency-audit.json` and `.audit/nameplate-dependency-final.json`. The new Manifold/OpenType packages were not listed in the original findings.

Existing consent-aware `trackDownload` receives a filename locally but only emits allowlisted tool/format fields. No names, SVG, project contents or filenames enter the event payload. The old overlapping-mesh editor and engine were removed; its small utility module remains for existing compatibility tests.

## Intentional limits

This is a bounded sign generator, not arbitrary CAD or a slicer. No complex-script shaping, raster vectorization, exhaustive independent triangle-intersection detection, exact wall thickness, physical stability certification or automatic slicer filament mapping. Font weights use the supplied font instance. Arbitrary glyph beveling is not exposed because offsets can collapse details; plate edge taper is supported and described as proportional on curved shapes. Conservative fit-to-plate allowances can leave extra whitespace; manually displaced artwork may require repositioning.
