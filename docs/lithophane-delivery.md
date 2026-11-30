# Lithophane Maker implementation report

Implementation date: 2026-11-30. Local repository upgrade; no deployment, push or production verification was performed. Earlier graphing-calculator and vase work is preserved.

## Result

The former flat/curved photo panel tool is now a six-shape workspace with a shared image-to-thickness pipeline, non-destructive cropping, original local samples, worker-based geometry and exports, a thickness-aware illuminated preview, and explicit mesh checks. Downloads are independent of WebGL. The route remains `/lithophane-maker/` and the Next.js static-export architecture is unchanged.

### Before and after assessment

These are evidence-based editorial assessments, not standardized measurements. The “before” numbers are supplied in the brief; they were not independently reproduced. Measured test/performance results are reported separately.

| Category | Brief's before score | Final review score | Remaining deduction |
|---|---:|---:|---|
| UI/UX | 8.0 | 9.0 | Extensive controls still require scrolling; physical mobile usability is unverified |
| Functionality | 7.7 | 9.0 | No self-intersection or physical print certification; no 3MF/mount designer |
| SEO | 7.8 | 9.4 | Local metadata/schema verification cannot establish live indexing or rankings |
| Content quality | 7.0 | 9.0 | No physically printed calibration examples or measured filament profiles |
| Internal linking | 8.6 | 9.2 | Strong published-tool workflow; deeper standalone guides remain a roadmap |
| Competitive readiness | 7.5 | 8.7 | Cross-browser, low-memory hardware and real printer testing remain |
| Overall | 7.8 | **9.0** | A substantial implementation with explicit verification limits, not a 10/10 claim |

### Implemented functionality

- PNG, JPEG and still WebP content/header validation before decoding; 20 MB, 32-megapixel and 16,000-pixel axis limits; decoded-size verification; EXIF-aware orientation; transparent-pixel compositing. Accepted images are reduced to a working raster no larger than 2,400 pixels per side / six megapixels. The original File remains in tab memory until replaced or removed.
- Browse/drop, loading and actionable errors, thumbnail, source dimensions and bytes, replace/remove, and stale-upload protection. Failed uploads retain the last working image.
- Original synthetic portrait, landscape and pet images plus a procedural geometric sample. [Asset provenance and exact generation prompts](lithophane-sample-assets.md).
- Brightness, contrast, gamma, black/white points, perceptual or linear grayscale, transparency background, inversion, flips and 90-degree rotation. Confirm/cancel crop with standard/custom aspect ratios, a draggable boundary, keyboard percentage fields, focus trapping and focus restoration.
- Flat, curved, cylinder, circle, heart and flat/curved night-light panels. Cylinder uses a shared periodic seam; clipped outlines have connected front, rear and side surfaces. No decorative stand or universal lamp-mount promise.
- Millimeters internally, optional inch entry, two-way aspect locking, Cover/Contain/Stretch, equal min/max thickness for uniform plates. Curved width is rear arc length; cylinder diameter is the inner diameter.
- Connected frames/rims, adjustable frame thickness and width, flat-panel corner rounding. Heart border width varies because its outline is scaled. The photo/frame boundary blends over one sample. Frames that would wrap a curved panel into itself are rejected.
- Draft 150, Standard 300, High 500, Ultra 800 and custom 32–800 targets. Pointer adjustments use a coarse 64-sample preview after a short debounce, then a settled preview capped at 150; exports rebuild at final quality. Angular/radial sampling is used for clipped rounded shapes. Typed-array memory budgets and a reported-low-memory device guard prevent the largest jobs.
- Cancellable workers, phase messages, stale-result isolation, retained previous preview on invalid geometry, and no geometry regeneration for camera/light-only changes.
- Processed image, 3D and illuminated modes; warm/neutral/cool light, intensity, ambient level and background; camera views, fit/reset, keyboard zoom, optional orbit/pan/touch interaction, grid, wireframe and fullscreen. Rendering is on demand. Geometry/material/control/observer/worker/object-URL cleanup is implemented; color buffers are reused during lighting changes.
- Binary and ASCII STL, safe shape-based filenames, exact file sizes, measured bounds/volume/counts and export validation details. Large ASCII exports are capped at 300,000 triangles because text serialization is disproportionately expensive.
- Five editable presets, strict versioned settings-only persistence and sharing, reset, copy print specifications and clipboard fallback. No photos or filenames enter storage, sharing URLs or analytics.

### Validation scope

Exports check finite coordinate triplets, valid indices, degenerate and duplicate faces, boundary and non-manifold edges, consistent winding, one connected component, positive signed volume and measured bounds. Coincident vertices are welded by quantized coordinate cells at `max(1e-7 mm, largest extent × 1e-8)`; this is not a nearest-neighbor tolerance search. Edge and face checks use typed arrays rather than per-edge JavaScript objects.

**Self-intersection testing, mechanical strength, physical lamp fit, electrical safety certification, slicer certification and physical printing were not performed.** The illuminated view uses illustrative exponential attenuation, not measured filament optics. These limitations are visible in the product.

## Verification

- Baseline: 904 repository tests passed, build succeeded, nine viewport screenshots, binary and ASCII downloads, no baseline browser page errors and no automated accessibility violations.
- Upgraded pure/core suite: **970 tests passed**, including **66 new tests**. Coverage includes image headers, transformations, alpha, grayscale, aspect/units, thickness endpoints and uniform volumes, all shapes with/without frames, multiple curve angles, rounded corners, topology faults, independent STL parsing and a high-resolution mesh.
- Main Chromium suite: **14 grouped checks**, **9 widths** (1920, 1440, 1280, 1024, 768, 430, 390, 360, 320), **10 browser STL downloads**. No horizontal overflow; preview precedes controls on mobile. Camera/context recovery, numeric drafts, crop, photo-aware presets/settings, search keyboard behavior, cancellation and final-quality export are exercised.
- Edge suite: **6 grouped checks**, covering coarse/settled pointer previews, all eight EXIF orientations against Sharp's independent decoder, large-file and decoded-pixel rejection, modal keyboard navigation, privacy and export with WebGL disabled. Together the browser suites contain **20 passing grouped checks**.
- Automated WCAG 2 A/AA, 2.1 A/AA and 2.2 AA scans: **zero violations in both themes**, plus the crop dialog. A sample-button visible-label mismatch and a delayed theme-transition contrast issue were found and corrected. Automated scans do not establish complete accessibility conformance.
- No image/filename persistence and no non-GET requests were observed in the tested photo workflows. Existing consent/download analytics were retained; no new tracking service was added.
- Firefox and WebKit were attempted but their Playwright executables are absent. They, real Safari/iOS, Android hardware and low-memory hardware remain unverified. Chromium testing is automated Windows desktop/emulation, not physical mobile testing.

Evidence: [main browser](../.audit/lithophane/browser.json), [edge browser](../.audit/lithophane/edge-browser.json), [other browsers](../.audit/lithophane/other-browsers.json), [unit test log](../.audit/lithophane-tests.log), [lint log](../.audit/lithophane-lint.log), [type-check log](../.audit/lithophane-types.log), [production build log](../.audit/lithophane-build.log).

## Representative exported files

These use the bundled synthetic portrait, Draft sampling, a 100 mm artwork width, 125 mm requested height, 0.8–3 mm image thickness and a 3 mm connected frame. Circle height follows its diameter. Cylinder uses its 80 mm inner diameter. Bounds below are X × Y × Z, in millimeters; sampling means curved/heart extrema can be slightly below their continuous limits.

| Shape | Measured bounds (mm) | Triangles | Binary bytes | Closed/manifold | Independent read/check |
|---|---|---:|---:|---|---|
| [Flat](../.audit/lithophane/verified-flat.stl) | 106.00 × 3.00 × 131.00 | 74,172 | 3,708,684 | Pass | Pass |
| [Curved](../.audit/lithophane/verified-curved.stl) | 103.80 × 17.33 × 131.00 | 74,172 | 3,708,684 | Pass | Pass |
| [Cylinder](../.audit/lithophane/verified-cylinder.stl) | 85.98 × 86.00 × 131.00 | 46,200 | 2,310,084 | Pass | Pass |
| [Circle](../.audit/lithophane/verified-circle.stl) | 106.00 × 3.00 × 106.00 | 91,200 | 4,560,084 | Pass | Pass |
| [Heart](../.audit/lithophane/verified-heart.stl) | 106.00 × 3.00 × 131.00 | 91,200 | 4,560,084 | Pass | Pass |
| [Night-light](../.audit/lithophane/verified-nightlight.stl) | 103.80 × 17.33 × 131.00 | 74,172 | 3,708,684 | Pass | Pass |

Every file was reopened with Three.js STLLoader and checked with the pre-existing, separately implemented vase mesh validator. All had zero open/non-manifold edges, zero inconsistent edges, one component and positive signed volume. This is independent parsing/topology verification, **not an external slicer or physical print test**. Full precision dimensions, volumes and configuration are in [export evidence](../.audit/lithophane/export-evidence.json).

## Performance

Lab machine: Windows, Intel Core i7-1255U, 12 logical CPUs, about 15.7 GiB RAM, Node 24.4.0. Results are local lab measurements; no field INP or real-user Core Web Vitals were collected.

Pure generation + topology validation + binary serialization of a 100 × 125 mm portrait plate took approximately 91 ms at Draft, 215 ms at Standard, 555 ms at High and 1,503 ms at Ultra. Ultra produced 2,047,996 triangles and a 102,399,884-byte STL. The process RSS reached about 448 MiB during this sequential run, which includes retained runtime allocations and is not an isolated per-job memory measurement. Do not extrapolate these desktop times to a phone.

Final Lighthouse and browser interaction measurements are recorded in [performance.json](../.audit/lithophane/performance.json) and [interaction.json](../.audit/lithophane/interaction.json). Baseline mobile performance was 56, LCP 4.43 s and CLS 0.055; desktop performance was 91, LCP 1.19 s and CLS 0.011. Mobile uses Lighthouse simulated throttling; desktop is unthrottled local Chromium. Compare benchmark indices as well as scores because host CPU conditions vary.

| Lab metric | Mobile before | Mobile final | Desktop before | Desktop final |
|---|---:|---:|---:|---:|
| Lighthouse performance | 56 | **84** | 91 | **100** |
| LCP | 4.43 s | **1.05 s** | 1.19 s | **0.61 s** |
| CLS | 0.054956 | **0.000032** | 0.010814 | **0.000219** |
| Total blocking time | 2,208 ms | **630 ms** | 149 ms | **3 ms** |
| CPU benchmark index | 1,273.5 | 2,820 | 1,402 | 2,455 |

Final Lighthouse accessibility, best-practices and SEO scores were **100 in both runs**. LCP and CLS targets were met in these lab runs. **The mobile performance target of 90 was not met.** Remaining startup costs include shared application JavaScript, layout and Three.js/WebGL initialization. Higher CPU benchmark indices in the final runs indicate a faster available host; the entire before/after gain cannot be attributed to code changes alone. Intermediate experimental reports are retained separately and are not the final measurements.

The final desktop interaction run reported 17 interactions above the 16 ms Event Timing threshold, a maximum/p98 reported duration of **56 ms**, and no main-thread long tasks during the tested interactions. Ultra STL download preparation took **1.38 s** in that browser run. This is a controlled desktop interaction sample, **not field INP, mobile input latency or a complete interaction census**.

## SEO and content

- Title: **Lithophane Maker – Free Photo to STL Generator | ThreeMelo**.
- Description: **Turn any photo into a 3D printable lithophane. Customize shape, size and thickness, preview in 3D and download STL for free. No server uploads.**
- Canonical: `https://threemelo.com/lithophane-maker/`; one H1, **Free Online Lithophane Maker**.
- Approximately **2,048 words of server-rendered content**, with a thickness diagram, shape/printing tables, troubleshooting, project ideas and 16 FAQs. Shared FAQ data supplies both visible answers and JSON-LD.
- WebPage, WebApplication, BreadcrumbList and FAQPage schema; no invented reviews or ratings. Existing sitemap includes the canonical; robots are `index, follow` and robots.txt allows crawling. These are local exported-site checks, not live search-index verification.
- Six shared related-tool cards: STL Viewer, STL Volume Calculator, 3D Printing Cost Calculator, G-code Viewer, Vase Generator and Nameplate Generator. Contextual article links support the actual photo-to-print workflow. Existing incoming lithophane links from STL Viewer, STL Volume Calculator and Cost Calculator were retained. No unpublished guide routes were linked.
- Original 1200 × 630 [social artwork](../public/social/lithophane-maker.png) uses the bundled synthetic portrait and actual model/illuminated renders. It explicitly labels the synthetic sample and simulated light.
- Printing guidance cites the primary [UltiMaker guide](https://support.ultimaker.com/articles/Knowledge/000002923) and [Prusa material guidance](https://www.prusa3d.com/product/pla-lithophane-filament-1kg/), checked 2026-11-30. Suggested layer heights are qualified starting points, not universal manufacturer settings.

## Screenshots

- [Desktop / light](../.audit/lithophane/after-light.png), [dark](../.audit/lithophane/after-dark.png), [mobile](../.audit/lithophane/after-mobile-workspace.png).
- [Image editor](../.audit/lithophane/after-image-editor.png), [illuminated preview](../.audit/lithophane/after-illuminated.png), [export report](../.audit/lithophane/after-export.png), [educational content](../.audit/lithophane/after-content.png).
- [Flat](../.audit/lithophane/after-shape-flat.png), [curved](../.audit/lithophane/after-shape-curved.png), [cylinder](../.audit/lithophane/after-shape-cylinder.png), [circle](../.audit/lithophane/after-shape-circle.png), [heart](../.audit/lithophane/after-shape-heart.png), [night-light](../.audit/lithophane/after-shape-nightlight.png).
- [WebGL fallback](../.audit/lithophane/after-no-webgl.png). The evidence directory also contains all nine before/after viewport captures and baseline downloads.

## Files changed for this upgrade

| Files | Purpose |
|---|---|
| `app/lithophane-maker/page.jsx`, `lithophane.css` | Route metadata/schema, local font loading, compact hero and responsive themed workspace/content |
| `components/LithophaneEditor.jsx` | Replaced the original editor with grouped controls, preview and validated export UI |
| `components/SiteHeader.jsx`, `scripts/browser-audit.mjs` | Matched the shared search button's accessible label to its visible keyboard hint and updated its existing browser assertion |
| `components/lithophane/Content.jsx`, `CropDialog.jsx`, `Field.jsx` | Static guide, accessible crop dialog and reusable committed numeric/range/toggle fields |
| `components/lithophane/useWorkspace.js`, `decode.js`, `worker.js`, `renderer.js` | Local image lifecycle, bounded decode, cancellable work and on-demand Three.js preview |
| `lib/lithophane/config.ts`, `image.ts`, `geometry.ts`, `validation.ts`, `exports.ts`, `content.mjs` | Strict settings, shared transforms, six-shape typed meshes, topology checks, pure STL and FAQ data |
| `lib/catalog.mjs` | Accurate tool description and six relevant related cards |
| `public/lithophane-samples/{portrait,landscape,pet}.webp` | Original synthetic local sample photos |
| `public/social/lithophane-maker.png` | Actual-model social card |
| `tests/lithophane-studio.test.mjs`, `tests/deployment.test.mjs` | 66 core tests and inclusion of extracted static content in route checks |
| `scripts/lithophane-{browser,edge-browser,evidence,assets,performance,interaction}.mjs` | Reproducible UI, export, artwork and performance evidence |
| `package.json` | Added `test:lithophane:browser` command; no dependencies added |
| `docs/lithophane-{audit,sample-assets,delivery}.md`, `.audit/lithophane*` | Baseline findings, provenance, report and actual evidence |

No legacy math API was removed; existing `lib/lithophane.mjs` tests still pass. No backend, sign-in, payment, advertisement or third-party processing service was added.

## Remaining limits and roadmap

Optional 3MF packaging, separate stand/mount design, calibrated filament profiles, accelerated self-intersection detection and physical print validation are deferred. ASCII has a documented text-memory limit; large sources and high resolution remain constrained by device memory. Polar sample spacing is nonuniform and its displayed grid spacing is approximate. A complex JPEG whose dimensions lie beyond the 512 KiB inspected header is rejected with an actionable unsupported-header message.

Mobile startup performance remains below the requested Lighthouse 90 target. Full-resolution sample files also serve the small sample thumbnails; separate thumbnail assets could reduce that noncritical transfer. Future performance work should measure changes against consistent CPU/GPU conditions and preserve reliable layout, input handling and accessibility.

Future standalone photo-selection, filament-calibration and lamp-fixture guides are content ideas only; no placeholder pages or URLs are published. Cross-browser and actual mobile/printer testing are the next verification priorities. This implementation does not warrant an automatic 10/10 score.
