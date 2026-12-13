# ThreeMelo Box Mockup Generator — final implementation audit

Audit date: **13 December 2026 (Asia/Karachi)**. Scope: the local production export of `/box-mockup-generator/`, not the deployed website. **Verdict: CONDITIONAL PASS.** No commit, push, or deployment was performed.

## 1. Executive summary

The former box editor has been replaced by a typed, local packaging studio with 23 presets, five structural models, independent six-face artwork editing, physical dimensions, materials, scenes, image/model/animation exports, and portable projects. The page retains ThreeMelo navigation, theme, consent, canonical URL, and static Next.js architecture. Twelve original examples were rendered by the actual editor.

The final repository suite passes **1,351 tests**. Production build, strict type checks, lint, full box browser workflow, edge cases, and runtime recovery checks pass. Final three-run Lighthouse medians are **94 mobile / 100 desktop performance**, with accessibility, best practices, and SEO at 100 in both profiles. This is a substantial improvement, but **not a defensible 10/10**: physical mobile devices, Firefox, comprehensive manual accessibility, and some advanced packaging realism remain unverified or incomplete.

## 2. Initial baseline

The initial working tree was clean on `main`. The existing application used Next.js static export, React, native Three.js, shared consent-aware analytics, and existing mockup utilities. Baseline commands were `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`; all passed, with **1,317 tests**. Evidence: `.audit/box-baseline-{tests,types,lint,build}.log`.

`scripts/box-baseline.mjs` recorded desktop/mobile screenshots, metadata, accessibility, and initial script requests. `node scripts/box-performance.mjs baseline` recorded three Lighthouse runs per profile before the changes. Evidence is under [.audit/box/baseline](.audit/box/baseline/).

The old editor supported six uploads, basic dimensions, five dimensional presets, three finishes, PNG, and GLB. The prior external provisional 6.9/10 was not adopted: it used an unspecified scope, while section 24 applies the user's expanded rubric to the inspected baseline.

## 3. Previous implementation weaknesses

The former `components/BoxEditor.jsx` and `components/box-engine.js` offered a small control set around a cuboid. Artwork stretched to faces without independent positioning, crop/fit, opacity, or flip controls. There was no portable project format, local project manager, bounded undo/redo, multi-angle ZIP, or animation export. Dimensional presets did not represent different packaging structures.

Three.js loaded automatically on the page. Observed initial JavaScript transfer was 318,866 gzip bytes; mobile median TBT was 2,345 ms. Automated accessibility already scored well, so that is preserved rather than claimed as a new baseline defect. Baseline screenshots and measurements remain available for reproduction.

## 4. Complete implemented feature inventory

| Area | Implemented behavior |
|---|---|
| Templates | 23 searchable/category-filtered presets: product, tall cosmetic, perfume, skincare, soap, medicine, supplement, tea, coffee, chocolate, cereal, food, software, digital product, electronics, phone accessory, jewelry gift, rigid gift, shipping, mailer, sleeve, drawer, and cube. Typed dimensions, constraints, structure, defaults, surface mapping, and generated thumbnails. |
| Structures | Beveled carton; separate rigid lid/base; closed mailer with tray, fold walls, lid and tuck tab; sleeve with inner pack; drawer with hollow tray and notched front. UI distinguishes shared carton proportions from different structures. |
| Dimensions | Width/height/depth, mm/cm/in, internal millimeters, proportion lock, reset, validation, 10–1,000 mm edges and maximum 20:1 ratio. Artwork survives template/dimension changes. |
| Artwork | Six independent exterior faces, upload/drop/replace/remove, thumbnails, PNG/JPEG/WebP/plain SVG, face colors, contain/cover/stretch, translation, scale, rotation, both flips, opacity, pointer positioning, keyboard-accessible sliders, transform/face/all reset, selected/all-face copy, unfolded face guide. |
| Materials | Ten presets: matte, glossy, satin, kraft, corrugated appearance, soft touch, textured paper, metallic, foil-like and coated. Roughness, metalness, clearcoat, clearcoat roughness, texture strength and stock color. Local procedural textures and environment. |
| Scenes/light | Eleven scenes: white, dark, daylight, warm, cool, gray, pastel, gradient, pedestal, floating and transparent. Overall/key/fill/rim/ambient illumination, light direction/color, shadow intensity/softness; standard/high quality. |
| Camera | Orbit/pan/zoom, fit/reset, all six face views, perspective/isometric-style, orthographic toggle, autorotation/speed, expanded workspace, deliberate touch interaction toggle. Idle/offscreen/hidden rendering pauses; reduced motion respected. |
| Workspace | Three-region desktop layout, collapsible controls, mobile editing tabs, persistent export access, project naming, undo/redo, errors/status announcements, model-settings text, light/dark themes and accessible dialogs. |
| Images | PNG with optional transparency/shadow, JPEG, WebP; eight requested size presets plus custom 128–4,096 px within 16 MP/device limits; padding, background, compression quality where applicable, filename, progress and recovery. |
| Other exports | Textured GLB in meters; selected-angle image ZIP; GIF and feature-detected WebM turntables with size/fps/duration/direction, progress and cancellation. |
| Projects/history | IndexedDB binary assets, named save/open/rename/duplicate/delete, recents, autosave/restore, clear storage, validated self-contained portable JSON, 40 history states with shared asset IDs and bounded decoded memory. |
| Examples/content | Twelve actual-render WebP examples with names, dimensions, alt text, category, description and customization action; substantial server-rendered guide, 15 visible FAQs, related tools, contextual links and preserved support address. |
| Privacy/analytics | All artwork processing and project persistence local; consent-aware allowlisted events and download tracking; no raw artwork, project contents, or original upload names in analytics. |

The examples use original generated typography/linework and generic identities. Capability research considered [BoxMockup](https://boxmockup.com/), [Pacdora](https://www.pacdora.com/tools/custom-box), [Mocks.ai](https://www.mocks.ai/mockups), and [Packview](https://packview.app/faq); no competitor code, branding, artwork, or interface was copied. This is a capability comparison, not an independently measured claim of superiority.

## 5. Features not implemented, incomplete, or unverified

- Structural models are **closed presentation approximations**. Opening/closing states, manufacturing dielines, accurate folded interiors, engineering-grade corrugation, and independent artwork on every internal component are not implemented. Six exterior surfaces are editable.
- Metallic/foil presets affect the whole material. Selective foil stamping, embossing, debossing, and spot UV are not implemented or advertised as available.
- Rendering is improved but not photorealistic: lighting, procedural grain, edge seams, and shadow softness remain simplified. Physical stock calibration and color-managed print proofing are outside the verified implementation.
- GIF is limited to 384 × 384, 72 frames, and 256 colors. WebM is real-time recording up to 720 × 720; exact duration/cadence depends on device throughput. No MP4 export is offered.
- No prior box project format existed. Version 1 is validated and unknown versions rejected; a migration from a historical schema cannot be demonstrated. Future versions will need explicit migrations.
- JPEG orientation relies on native browser image decoding; a dedicated EXIF fixture matrix was not run. Private-browsing storage restrictions, quota exhaustion, extended memory soak, real low-memory devices, and all export formats in every browser remain unverified.
- Firefox crashed before page creation. Physical iOS Safari, Android Chrome, and desktop Safari were not tested. WebKit and touch emulation are listed separately below.
- Automated accessibility is not a complete WCAG 2.2 AA certification. Full screen-reader, manual contrast/touch-target review, and field INP are unverified.
- Live hosting, DNS, indexing, Search Console, and production analytics delivery were not tested. No new ads were enabled. The existing site-generated social card was retained; no new bespoke social composition was produced.

These limitations prevent a full PASS and a 10/10 score. They are not hidden behind enabled placeholder controls.

## 6. Architecture decisions

`Launch.tsx` renders a lightweight original preview and loads the studio after an explicit edit action. This keeps search-readable content available while deferring substantial editor hydration and WebGL. `Studio.tsx` coordinates state and history; config, geometry, image processing, renderer, persistence, and animation have separate typed modules under `lib/box/`.

Native Three.js matches the repository. Local `RoomEnvironment`/PMREM and procedural textures avoid remote HDR/texture downloads. Upload processing reuses existing book/shirt validation helpers. ZIP and GIF encoding reuse existing mug/logo utilities. Shared engines were not rewritten.

Image export temporarily configures the renderer with a cloned camera, copies pixels synchronously into a separate canvas, and restores live state in `finally` before asynchronous encoding. This preserves the preview color pipeline and dimensions even on an allocation failure. High-resolution face textures are temporary and disposed. GLB export clones only the package and converts render units to meters. Geometry, textures, environments, listeners, streams, and workers have cleanup paths.

Asset IDs avoid copying image buffers per history entry. Upload epochs and per-face counters prevent stale asynchronous replacements. Imported project data is reconstructed through explicit schema/range checks rather than merged blindly into application state.

## 7. Changed files and final Git scope

Tracked modifications:

- `app/box-mockup-generator/page.jsx`: metadata, SSR guide and schemas.
- `app/glb-viewer/page.jsx`: one contextual reciprocal box link.
- `components/BoxEditor.jsx`: compatibility entry for the new studio.
- `lib/analytics.mjs`: box event allowlist.
- `package.json`: box validation/asset scripts; no dependency changes.
- `tests/analytics.test.mjs`, `tests/deployment.test.mjs`: include extracted box components/content in existing assertions.

New implementation: `components/box/{Launch,Studio,Fields,Content,ExampleButton}.tsx`, `components/box/studio.css`, `lib/box/{config,artwork,geometry,engine,projects,animation}.ts`, and `public/box/examples/0.webp` through `11.webp`.

New verification: `tests/box-studio.test.mjs`; `scripts/box-{assets,baseline,browser,edge-browser,compatibility,performance,project-diagnostic,runtime-browser,visual-review}.mjs`; `.audit/box/` and `.audit/box-*.log`; this report. Existing legacy `components/box-engine.js` and `lib/box-utils.mjs` remain untouched for compatibility. No lockfile changes.

The final status is an **uncommitted working tree on main**, with seven modified tracked files and the new files/directories above. Exact machine-readable status is saved to `.audit/box/final/git-status.txt`. No pre-existing user changes were overwritten; temporary runs of existing audits preserve their original reports.

## 8. Dependencies

**No dependencies were added.** Installed versions inspected: Next 15.5.29, React/React DOM 19.3.1, Three 0.180.0, TypeScript 6.0.3, Playwright 1.65.1, Lighthouse 13.6.0. Existing browser automation, image decoding, GIF worker, ZIP writer, and Three exporters were sufficient. No paid API, authentication, hosted database, remote rendering, or backend service was introduced.

## 9. Before-and-after visual comparison

| Evidence | Before | After |
|---|---|---|
| Desktop | [1440 px baseline](.audit/box/baseline/1440.png) | [Workspace](.audit/box/final/desktop-workspace.png) |
| Mobile | [390 px baseline](.audit/box/baseline/390.png) | [Portrait viewport](.audit/box/final/mobile-viewport.png) |
| Gallery | No equivalent original gallery | [All twelve examples](.audit/box/final/example-gallery.png) |
| Artwork | Baseline upload controls | [Face editing](.audit/box/final/artwork.png) |
| Export/projects | Baseline PNG/GLB controls | [Export](.audit/box/final/export-dialog.png), [projects](.audit/box/final/projects.png) |
| Materials/scenes | Three basic finishes | [White](.audit/box/final/white-studio.png), [dark](.audit/box/final/dark-studio.png), [kraft](.audit/box/final/kraft.png), [glossy](.audit/box/final/glossy.png) |
| Themes/layout | Existing site theme | [Light workspace](.audit/box/final/light-workspace.png), [landscape](.audit/box/final/landscape-viewport.png) |

These are application screenshots and real exports, not conceptual mockups. Some earlier full-page captures contain lazy-image blanks or very tall compositor artifacts; the bounded workspace/gallery/viewport captures above are the preferred visual evidence. The fixed site header is hidden only during the tall gallery screenshot to prevent it covering gallery cards. Desktop hierarchy, face controls, mobile stacking, and representative artwork were inspected. Pale stock, simplified shadows, and restrained linework are visible limitations rather than evidence of photographic realism.

## 10. Functionality test results

| Command | Final result |
|---|---|
| `npm test` | **1,351 passed, 0 failed, 0 skipped**; baseline 1,317 plus 34 new box tests |
| `npm run typecheck` | PASS across all configured TypeScript projects |
| `npm run lint` | PASS |
| `npm run build` | PASS; static export generated |
| `node scripts/box-browser.mjs` | PASS; 14 end-to-end check groups |
| `node scripts/box-edge-browser.mjs` | PASS; 9 edge-case groups |
| `node scripts/box-runtime-browser.mjs` | PASS; color agreement, GPU-error recovery, animation cadence, reduced motion |
| `node scripts/box-compatibility.mjs` | Four contexts pass; Firefox NOT VERIFIED |
| `node scripts/box-performance.mjs` | Six final Lighthouse runs completed |

`npm run test:box:browser` runs the main and edge suites. Serve the production export first with `node scripts/audit-server.mjs out 4210`. Browser scripts accept `BOX_URL` where defined; the performance script uses port 4210. Windows Chromium paths in the scripts may need `CHROME_PATH` or a local path adjustment on another machine.

Unit coverage includes all 23 presets, conversions, locks, dimension safety, configuration validation, history isolation, actual structural geometry, normals/UV orientation, and rays verifying that exterior artwork is not hidden by structure. Browser coverage exercises asymmetric six-face artwork, placement, materials, scenes, output files, projects and mobile workflows. Logs: `.audit/box-final-{tests,types,lint,build}.log`, `.audit/box-{browser,edge,runtime}.log`.

Earlier development runs exposed real issues that were fixed: occluded structural artwork, camera/resize behavior, export color/state handling, and excess initial hydration. Harness failures also occurred: a five-second import timeout, querying an offscreen drag target, and matching Next.js's empty route announcer as a viewer error. Final assertions use the actual viewer error element and meaningful file/pixel checks; the final suites pass. Existing source-inspection tests were updated for extracted files, without dropping their behavioral assertions.

Acceptance scenarios A–H and J are covered by the final workflow/edge reports. Scenario I passes a bounded 30-replacement check, not an unlimited memory-soak guarantee.

## 11. Browser compatibility results

| Browser/context | Version | Result and scope |
|---|---|---|
| Playwright Chromium desktop | 148.0.7778.96 | PASS: preview, upload, decoded exact 512 px PNG, theme, responsive layout; full workflow also uses Chromium |
| Microsoft Edge | 159.0.4402.55 | PASS for compatibility workflow |
| Android-style touch emulation | Chromium 148.0.7778.96 | PASS for compatibility workflow; not a physical Android device |
| Playwright WebKit, mobile viewport | 27.2 | PASS for compatibility workflow; not physical Safari/iOS |
| Firefox | 159.0 | **NOT VERIFIED**: `browserContext.newPage: Target crashed` before visiting the application |
| Physical Android/iOS, desktop Safari | — | **NOT TESTED** |

Evidence: [.audit/box/final/compatibility.json](.audit/box/final/compatibility.json). No claim is made that every animation encoder works in every passing browser. WebM is offered only when recording support is detected; GIF remains an alternative.

## 12. Desktop and mobile results

Widths **320, 375, 390, 414, 768, 1024, 1440 and 1920 px** passed document overflow checks and have actual screenshots. The 390 px workflow uploads artwork, changes editing controls, and downloads a valid image. Expanded workspace supports Escape and returns focus to Expand. Native dialog close/Escape and focus return are checked. An additional 844 × 390 landscape capture checks overflow.

The mobile editor uses settings/artwork tabs rather than compressed desktop sidebars. Touch orbit is deliberately opt-in so normal page scrolling remains available. Results describe emulator/browser viewports, not physical-device ergonomics or thermal/memory testing.

## 13. Export validation

- PNG/JPEG/WebP were decoded and checked for exact requested dimensions, including a 4K image. Transparent PNGs contain actual alpha-zero and opaque pixels. Six asymmetric face exports verify both horizontal and vertical marker placement; flips, zero opacity, and contain/cover/stretch produce distinguishable pixel results.
- Preview/export color comparison reports **0.817 mean absolute RGB channel difference on a 0–255 scale** in the controlled 512 px case. This checks pipeline agreement, not print color accuracy.
- A forced GPU allocation error gives a user-facing error; a subsequent PNG succeeds and the original preview drawing-buffer dimensions are restored. Cancellation also recovers the editor.
- The GLB is **276,324 bytes**, with seven mesh/image records in the tested carton fixture. Its header, JSON, embedded textures, geometry-only scope and scale are inspected; the actual file loads in ThreeMelo's independent GLB Viewer flow. [Viewer screenshot](.audit/box/final/glb-viewer.png).
- The ZIP contains front, back, left, perspective and isometric PNGs. Each image is decoded; Python `zipfile.testzip()` independently validates CRCs. [Artifact integrity](.audit/box/final/artifact-integrity.json).
- GIF is independently recognized as **24 frames**, with sampled frame decoding; WebM loads as playable **256 × 256** video in the test. Downloading a file alone is not the pass criterion. Frame-accurate WebM timing under load is not guaranteed.

Evidence: `browser.json`, `runtime.json`, `package.glb`, `angles.zip`, `turntable.gif`, `turntable.webm`, and image outputs under `.audit/box/final/`.

## 14. Project persistence validation

Named save, open, rename, duplicate, delete, autosave after reload, and new-project/portable-import flows pass. The portable project is imported **after clearing IndexedDB**, then re-exported: normalized configuration and embedded artwork bytes match exactly. The final main-suite import took 168 ms on this machine; this is diagnostic timing, not a guarantee.

Corrupt JSON, unknown schema, invalid geometry, missing artwork, and external asset references are rejected. Limits cover compressed/portable size, asset count, retained decoded memory, dimensions and transforms. Project-list cursors read metadata without eagerly retaining every binary asset. UI errors catch failed storage operations and explain that local storage is not permanent backup. Actual quota-exhaustion/private-mode fixtures remain unverified.

## 15. Accessibility results

Final axe checks report **zero violations** for the tested workspace and export dialog; Lighthouse accessibility is 100. Controls have explicit labels; important changes use status/error announcements. Selection uses names/states as well as color. The model summary provides textual dimensions, structure, material, scene and face-artwork state. Face transforms and camera buttons provide keyboard alternatives to direct canvas manipulation.

Dialog Escape/focus return and expanded-workspace focus handling pass. Reduced motion is checked with equal canvas captures while autorotation is enabled. These results do not constitute complete WCAG 2.2 AA or screen-reader certification.

## 16. Lighthouse baseline and final medians

Three fresh runs per profile against the local gzip-served production export; Lighthouse 13.6.0. Mobile uses Lighthouse's simulated mobile throttling. Desktop uses provided/unthrottled measurements at 1440 × 900. Baseline and final use the same script/profile definitions. Scores below are medians, not the best run.

| Metric | Baseline mobile | Final mobile | Baseline desktop | Final desktop |
|---|---:|---:|---:|---:|
| Performance | 72 | **94** | 76 | **100** |
| Accessibility | 100 | 100 | 100 | 100 |
| Best practices | 100 | 100 | 100 | 100 |
| SEO | 100 | 100 | 100 | 100 |
| LCP | 776.638 ms | **2,378.553 ms** | 675.736 ms | **558.535 ms** |
| CLS | 0.000644 | **0.001738** | 0.010305 | **0.001315** |
| TBT | 2,345.181 ms | **233.387 ms** | 583.801 ms | **0 ms** |

Final mobile scores were 94, 97 and 93. A previous run's median was 98, but the table uses the last completed run. Mobile LCP is slower than the former minimal page because the new initial view includes an original rendered poster; it remains under 2.5 seconds in these final runs. Mobile TBT is substantially improved but above 200 ms in the final median, so it is not reported as zero or a field responsiveness pass.

These are page-load measurements **before opening the studio**. Explicit activation measured 1,300 ms in a separate local test. Runtime rAF cadence was approximately 60.3 callbacks/sec with 16.9 ms p95 gaps over two seconds on Intel Iris Xe/D3D11; this is not a sustained physical-mobile rendering benchmark. Field Core Web Vitals/INP are unverified. Raw reports and medians are in `.audit/box/{baseline,final}/`.

## 17. Bundle changes

| Measurement | Baseline | Final |
|---|---:|---:|
| Observed initial runtime script transfer, gzip | 318,866 bytes / 12 requests | **118,723 bytes / 7 requests** |
| Next route size | 6.07 kB | **2.17 kB** |
| Next route first-load JS estimate | 113 kB | **110 kB** |
| Additional scripts on studio activation | Included in automatic baseline load | **215,560 gzip bytes** |

Initial observed JavaScript transfer fell approximately **62.8%**. After activation, total scripts are approximately 334,283 gzip bytes, reflecting the expanded functionality; this is not a claim that total editor code shrank. Next's build estimate differs from observed network transfer. GLB and animation code load when needed. Below-fold gallery images are lazy-loaded. Evidence: build logs, baseline `browser.json`, final `runtime.json`, and `bundle.json`.

## 18. SEO metadata verification

The canonical remains **https://threemelo.com/box-mockup-generator/**, with HTTPS and the existing trailing slash. One H1 reads “Free 3D Box Mockup Generator.” Title: “Free 3D Box Mockup Generator – Packaging Studio.” Description matches implemented editing/export/project functionality. Open Graph and Twitter metadata and the existing original site social image resolve. No noindex, duplicate tool route, ranking promise, invented review, or search-volume claim was introduced.

Guide, examples, FAQ questions/answers and related links appear in server-rendered HTML, independently of WebGL activation. The content distinguishes presentation models from manufacturing dielines and explains local-storage/export limits.

## 19. Structured data verification

Production HTML contains WebPage, WebApplication, 15-question FAQPage, twelve ImageObject entries, the existing single BreadcrumbList, and the global Organization. FAQ JSON-LD is generated from the same source as visible answers. Free access/offer matches the application; there are no fake ratings or review aggregates.

JSON parsing and local consistency assertions pass. [Schema.org WebApplication](https://www.schema.org/WebApplication) and [Google structured-data policies](https://developers.google.com/search/docs/appearance/structured-data/sd-policies) informed the representation. An externally submitted rich-result validation was not performed, and schema presence does not guarantee search features or rankings.

## 20. Sitemap verification

The existing `python scripts/audit-seo.py` checks the production export, XML sitemap, robots directives, canonical consistency and link graph. Final result: **36 sitemap URLs, 30 published tools, 6 core pages, 171 rendering assets checked; zero errors, duplicate URLs, broken URLs, canonical mismatches, orphan pages, or noindex pages**. Robots and sitemap XML pass. The final report is copied to `.audit/box/final/seo.json`, preserving the pre-existing root report. The tool route is present once; no new indexable routes were added.

## 21. Internal linking audit

All 36 distinct local page paths collected from the box page returned HTTP 200 in the main browser suite. Contextual copy links to bottle, book, mug, shirt, logo, text, GLB and general model viewers, plus the tools directory. The tool remains discoverable from the homepage/catalog and related-tool system. Existing contextual incoming box links were checked in related mockup content; the GLB Viewer now includes a relevant reciprocal link.

The site-wide SEO audit checks fragment targets, canonical destinations, sitemap reachability and orphan pages. Support remains `everydaytools.pro@gmail.com` through the existing site convention. No link points to a fabricated tool route.

## 22. Privacy and security verification

The final browser workflow records **zero external requests**, zero page errors and zero console errors with analytics consent denied. Artwork is decoded, rasterized, edited, stored and exported locally. Analytics reuse the existing consent gate and sanitized allowlists; failures cannot prevent the download click. No filenames/image buffers/project content are sent as box event payloads.

Tests reject corrupt artwork, a 21 MB file, a 256 MP declared image, executable SVG and externally referenced SVG. SVG is rasterized rather than inserted as DOM markup. Upload epochs prevent removed/stale assets from reappearing. Imported projects allow embedded validated raster assets, not arbitrary remote URLs or executable fields.

A 30-template/upload replacement test retains **14 live GPU textures before and after**. Idle draw activity stops. Context loss/restoration recovers; WebGL-unavailable fallback preserves 2D editing and portable project download. This bounded evidence does not prove all-device memory stability or replace a security audit. No new advertising, cloud storage or third-party processing was introduced.

## 23. Regression testing results

All existing tests remain in the 1,351-test passing suite. Shared changes are limited to analytics allowlisting, test source discovery and one contextual GLB page sentence. Bottle, mug, shirt, book, homepage, tools directory and the other collected routes return successfully. The exported box GLB loads in the existing viewer.

The existing `scripts/mug-regression.mjs` was rerun with `MUG_URL=http://127.0.0.1:4210`: **PASS, zero page errors**, including persisted favorites, theme, shared tools menu/search, Escape, homepage filtering/30-tool catalog, footer, mobile mug upload-to-export, and WebKit preview/export. Its original evidence files were restored after copying this run to `.audit/box/final/regression-*`. See `.audit/box-shared-regression.log` and `regression-regression.json` for results. This is targeted shared regression coverage; every feature of every unrelated tool was not manually retested.

## 24. Weighted before-and-after scorecard

These are editorial, evidence-informed implementation scores, not independent product ratings or certification. Unverified physical-device, Firefox and manual-accessibility criteria remain unverified and prevent full scores; the numeric categories assess the verified scope and documented implementation only.

| Category | Weight | Before /10 | After /10 | Evidence/qualification |
|---|---:|---:|---:|---|
| Core functionality | 15% | 6.0 | 8.5 | Full workflow; closed structures only |
| Advanced artwork editing | 15% | 3.0 | 9.0 | Six-face pixel checks and transformations; EXIF matrix unverified |
| Rendering quality and realism | 10% | 4.0 | 7.5 | Separate components/PBR; simplified shadows and interiors |
| Export and project management | 12% | 3.0 | 8.5 | Real decoded artifacts and storage-cleared restore; animation/device limits |
| Desktop UI/UX | 10% | 5.0 | 8.5 | Functional three-region workspace and dialogs; no independent usability study |
| Mobile UI/UX | 8% | 4.0 | 8.0 | Eight widths/touch workflow; physical devices unverified |
| Technical and on-page SEO | 10% | 7.0 | 9.5 | Local SSR/canonical/schema/link evidence; live indexing unverified |
| Content quality | 5% | 4.0 | 8.5 | Useful original guide/FAQs and examples; editorial judgment |
| Internal linking | 5% | 8.0 | 9.0 | Contextual links and site graph verified locally |
| Performance, accessibility, privacy, reliability | 10% | 6.0 | 8.5 | LH/axe/recovery/memory evidence; Firefox/field/manual gaps |
| **Weighted total** | **100%** | **4.83** | **8.56** | Sum of score × weight; not 10/10 |

## 25. Remaining blockers and limits

No critical failure remains in the final executed box workflow, build, type checks, lint, file decoding, project preservation, or tested local links. Full release confidence is limited by Firefox's pre-page crash, absent physical-device verification, manual accessibility gaps, short memory-soak duration, and incomplete advanced structural realism. Final mobile TBT remains 233 ms in the latest median. The implementation must not be advertised as a manufacturing tool or fully verified on every browser.

## 26. Recommended release steps

1. Review the uncommitted implementation and the actual artifacts linked here.
2. Reproduce Firefox on a functioning browser installation; test physical Android/iOS and desktop Safari, including large uploads, storage restrictions, touch scrolling, and supported exports.
3. Complete keyboard/screen-reader accessibility review and a longer memory/thermal soak. Add EXIF fixtures and measured quota-failure cases before claiming full compatibility.
4. If code changes, rerun the relevant tests, production build, box workflow and affected performance checks. Keep the canonical URL and existing sitemap route.
5. Obtain explicit authorization before commit, push or deployment. After an authorized deployment, check hosted headers/assets, canonical/social metadata, consent behavior and actual field metrics. This audit has not performed those actions.

## 27. Final verdict

**CONDITIONAL PASS.** The implemented core studio is supported by passing build/type/lint checks, 1,351 tests, real export inspection, project recovery, local privacy evidence and responsive browser workflows. Specific compatibility, physical-device, manual-accessibility and realism requirements remain incomplete or unverified. A full PASS or 10/10 would overstate the evidence.
