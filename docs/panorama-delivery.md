# ThreeMelo 360 Image Viewer delivery report

Date: 2026-12-03, Asia/Karachi. Scope: the existing `/360-image-viewer/` route in the local Next.js repository. The upgrade is implemented and its production export passes the viewer regression suite. It has not been deployed to threemelo.com.

## A Initial audit

The existing implementation already processed images locally, used the shared ThreeMelo design and consent system, supported three shader projections, mouse/touch navigation, optional orientation input and PNG screenshots. Its static page used the established metadata and sitemap architecture. The documented limits were 50 MB and 64 megapixels.

Confirmed weaknesses and bugs:

- The renderer scheduled an animation frame continuously, including static scenes and hidden pages.
- Screenshot resizing did not update the shader aspect uniform. Exports could stretch the view.
- Loading was blocked while another image decoded, preventing replacement or cancellation. Validation trusted the filename and decoded before checking dimensions.
- GPU handling checked maximum texture edge but not a practical pixel budget. Diagnostics did not reveal reduced rendering resolution.
- The renderer did not handle context loss/restoration. It registered anonymous input listeners without an explicit disposal path.
- Camera controls exposed only field of view. There were no numeric yaw/pitch controls, projection-specific field-of-view ranges, shortcut help or image removal.
- The initial scene was a generated illustration, with no named photographic sample library. Educational content was approximately 173 words.
- The visible breadcrumb and category breadcrumb schema did not describe the same navigation.

The existing production export requested 1,125,652 decoded JavaScript bytes during initial loading. Its screenshot and resource measurements are retained in `.audit/panorama/before.png` and `baseline.json`. Baseline Lighthouse navigation failed with `CHROME_INTERSTITIAL_ERROR`; baseline category scores are unverified.

## B Implementation summary

The workspace has a 300px desktop sidebar, a dominant panorama canvas, an intentional empty state, visible loading/cancellation messages, collapsible advanced settings and diagnostics. Mobile presents the canvas and image selection before the settings. Both shared color themes, typography, navigation, favorites, copy-link action, footer and consent behavior are preserved.

Typed modules manage file signatures, encoded dimensions, bounded JPEG EXIF orientation and GPano metadata, image preparation, camera state and rendering. Decoding is serialized and stale requests close their bitmaps. The existing projection approach remains in Three.js: perspective, equidistant fisheye and stereographic little planet. Camera controls include drag, wheel, pinch, buttons, keyboard, numeric yaw/pitch/FOV, signed auto-rotation speed, reset, fullscreen and permission-driven orientation input.

JPEG, PNG and WebP inputs retain the 50 MB and 64-megapixel limits. Rendering respects the GPU edge limit, an 8192px application edge cap, and a conservative texture budget of 16 million pixels on non-touch devices or 4 million on touch devices. Canvas drawing uses at most 1.5 device pixel ratio and 4 million pixels. Diagnostics distinguish source and texture dimensions.

Screenshots support PNG and JPEG quality, viewport/custom dimensions and 720p/1080p/1440p/2160p presets within GPU limits. Maximum export edge is 4096px or the lower GPU limit, with a 16-megapixel area ceiling. The renderer changes the aspect uniform for export and restores normal dimensions afterward. It does not continuously preserve the drawing buffer.

Three genuine 2048 × 1024 photographic panoramas are self-hosted with small WebP previews. Full images total 846,287 bytes and previews total 20,016 bytes. The original generated mountain illustration remains available, explicitly labeled as a demo. Source URLs and licenses are recorded in `public/panoramas/sources.json`. Poly Haven permits commercial use under [CC0](https://polyhaven.com/license).

Rendering runs on demand, with animation paused when hidden and manual gestures temporarily pausing auto rotation. Textures, bitmaps, geometry, material, renderer, event listeners, animation frames and observers have cleanup paths. A lost context presents recovery instructions and a restart action.

Selected images, filenames and metadata are not uploaded or persisted. Only the existing consent-controlled download tracker is called, using a generic filename; the tracker emits tool/format fields. No backend, accounts, paid services, ads or runtime dependencies were added. `@types/three` is a development dependency aligned with Three.js 0.180. The page is still a static Next.js export for the existing deployment architecture.

## C Modified files

The complete file inventory follows at the end of this report. It includes source files, assets and generated verification evidence. Pre-existing T-shirt editor changes and other user modifications remain intact. The additional changes outside the panorama implementation are narrowly scoped:

- `components/stl/engine.js` returns an explicit `Float32Array` for its procedural sample, resolving a type mismatch revealed by the new Three.js declarations.
- `tests/analytics.test.mjs` includes the new panorama component directory while preserving the earlier T-shirt directory change.
- `tests/contact.test.mjs` excludes generated `.audit` artifacts and downloaded browser distributions from its source-mailbox scan.
- `package.json` and `package-lock.json` add development declarations and panorama verification commands.
- `seo-audit-results.json` records the actual sitewide export audit, including its unrelated vase-fragment findings.

## D Feature verification

| Feature | Implemented | Tested | Passed | Limits |
| --- | --- | --- | --- | --- |
| JPEG, PNG, WebP loading | Yes | Unit and real browser | Yes | Browser-decodable still images only |
| Signatures, malformed files, 50 MB / 64 MP limits | Yes | Unit and browser fixtures | Yes | Decoding remains browser-managed |
| Replacement, cancel, removal, reset | Yes | Rapid selection, repeated replacement and pending fetch | Yes | An active browser decode cannot be forcibly interrupted; stale results are released |
| Aspect-ratio warning and 8K downscaling | Yes | 8192 × 4096 fixture and nonstandard image | Yes | Device budgets intentionally reduce texture detail |
| JPEG EXIF orientation | Yes | All eight tag values in unit tests; rotated JPEG in browser | Yes | Other EXIF fields are not parsed |
| GPano crop and initial view | Yes | Embedded JPEG XMP, camera values and exported blank region | Yes | Standard `GPano:` fields in the first 1 MB; not a general XMP parser |
| Perspective, fisheye, little planet | Yes | Switching, visual inspection and exports | Yes | Instant changes; no animated projection transition |
| Mouse drag, wheel and buttons | Yes | Browser interaction | Yes | Camera limits vary by projection |
| Touch drag and pinch | Yes | Chromium mobile emulation with CDP touch events | Yes | Physical mobile devices unverified |
| Numeric yaw, pitch, FOV and speed | Yes | Browser inputs and unit bounds | Yes | Yaw wraps at ±180° |
| Auto rotation and reduced motion | Yes | Browser rotation start/stop/direction and reduced-motion context | Yes | Rotation starts only after explicit opt-in |
| Device orientation | Yes | Simulated permission denial/grant and sensor events | Yes | Real iOS/Android sensors unverified |
| Keyboard and fullscreen focus | Yes | Actual browser keystrokes and focus assertions | Yes | Native fullscreen depends on browser support |
| PNG/JPEG screenshots | Yes | Decoded export files, dimensions, orientation and quality control | Yes | Different aspect ratios change horizontal coverage |
| 720p through 4K, custom and viewport export | Yes | Exact output dimensions and renderer restoration | Yes | Device capability and 16 MP cap |
| Resource disposal | Yes | Texture creation/deletion balance over repeated replacement | Yes | Not an exhaustive driver-level leak proof |
| Context loss/restoration and unavailable WebGL | Yes | `WEBGL_lose_context` and unavailable-context simulation | Yes | Browser/driver recovery remains device-dependent |
| Three photographic samples and original demo | Yes | Local asset dimensions, loading and switching | Yes | Photographic previews are 2K, not full camera resolution |
| Responsive layout | Yes | 320, 375, 390, 430, 768, 1024, 1440, 1920px in both themes | Yes | Physical phones unverified |
| Accessibility | Yes | Axe WCAG 2.2 tags, Lighthouse and keyboard/focus tests | Yes | No manual screen-reader certification |
| Local processing privacy | Yes | Network observation and existing analytics privacy tests | Yes | Existing site analytics still follows consent settings |

The final primary browser suite passed **69 checks**, with zero uncaught browser errors and zero console errors. Its dark/light Axe scans found zero violations. Chromium mobile emulation passed nine additional checks; Microsoft Edge, Firefox and the installed WebKit desktop engine each passed four compatibility checks. WebKit on Windows is not a claim of physical Safari or iOS certification.

## E SEO verification

- Title: **360° Image Viewer – Free Online Panorama Viewer | ThreeMelo**
- Description: **View 360° photos and equirectangular panoramas online. Rotate, zoom, switch projections and capture screenshots privately in your browser.**
- Canonical: **https://threemelo.com/360-image-viewer/**, preserving `trailingSlash: true`.
- H1: **Free Online 360° Image & Panorama Viewer**; exactly one primary H1.
- Robots: **index, follow**; local production route returned HTTP 200.
- Structured data: one `WebApplication` with free offer and existing publisher reference; one `BreadcrumbList` matching Home → 3D viewers → 360° Image Viewer; the existing sitewide Organization remains. No ratings or reviews were invented. FAQ markup was omitted; all 15 FAQ answers are present in static HTML.
- Open Graph and Twitter use the absolute existing social image URL `https://threemelo.com/social/360-image-viewer.png`.
- Sitemap: route remains included among 36 normalized URLs. Robots permits crawling and points to the sitemap.
- Confirmed internal destinations: `/`, `/tools/#3d-viewers`, `/3d-model-viewer/`, `/3d-room-planner/`, `/3d-floor-plan-generator/`, `/glb-viewer/`, `/obj-viewer/`, `/contact/`. All returned 200 locally. The existing Room Planner contextual reciprocal link and directory links remain.

The sitewide SEO command exited with failure because its static fragment checker reported **14 existing `#vase=...` state links** on the vase generator. Those encode application state rather than element IDs. No panorama findings were reported. Across the export, the audit found zero broken URLs, canonical mismatches, orphan pages, duplicate URLs or noindex pages. Production CDN behavior and actual search indexing were not tested.

## F Performance results

Final measurements use Lighthouse 13.6.0 against the production export on the repository's localhost gzip audit server, with standard simulated mobile/desktop throttling. One final run was collected for each mode after the interaction suites had finished.

| Measurement | Mobile | Desktop |
| --- | --- | --- |
| Performance | 100 | 100 |
| Accessibility | 100 | 100 |
| Best practices | 100 | 100 |
| SEO | 100 | 100 |
| FCP | 1.057 s | 0.286 s |
| LCP | 1.057 s | 0.286 s |
| Total blocking time | 59.5 ms | 0 ms |
| CLS | 0.001333 | 0.001761 |
| Speed index | 1.199 s | 0.350 s |

Initial requested decoded JavaScript fell from **1,125,652 to 428,850 bytes**, a **61.9% reduction**, because Three.js and the renderer now load on first image selection. These are browser resource byte totals, not gzip transfer sizes. Next.js reports a **12.1 kB route** and **119 kB first-load JavaScript** for the production build. The GPU engine is an interaction-loaded chunk.

An earlier diagnostic run over an uncompressed Python server measured 81 mobile and 46 desktop performance. That desktop run also used mobile-style throttling. It is retained as diagnostic evidence and is not directly comparable to the final correctly configured run. Baseline Lighthouse scores remain unavailable. Field LCP, INP and CLS have not been measured; TBT is not INP. No field score or ranking improvement is guaranteed.

## G Test results

| Command or check | Result |
| --- | --- |
| `npm run lint` | Passed |
| `npm run typecheck` | Passed across all four existing TypeScript configurations |
| `npm test` | 1,065 passed, 0 failed, including 11 new panorama tests |
| `npm run build` | Passed; 41 static pages generated |
| `scripts/panorama-browser.mjs` | 69 passed on final production export |
| `scripts/panorama-edge-browser.mjs` | All four browser configurations passed |
| Axe dark/light | Zero violations in both scans |
| `scripts/panorama-performance.mjs final` | Valid mobile and desktop reports; four 100 scores in each |
| `python scripts/audit-seo.py` | Panorama passed; sitewide command reports 14 existing vase state-fragment findings |
| `npm audit` | Existing dependency advisories remain; see below |

The build still emits the repository's existing warning that the Next.js ESLint plugin is not configured. No lint/type rule was disabled. Tests use the existing Node test runner, Playwright, Axe and Lighthouse infrastructure.

## H Evidence-based ratings

These are engineering assessments of this implementation, separate from Lighthouse scores.

| Area | Rating / 10 | Remaining deduction |
| --- | --- | --- |
| UI/UX | 9 | No usability study with external users |
| Functionality | 9 | Real mobile sensor/fullscreen combinations remain unverified |
| On-page SEO | 9 | Content and intent coverage verified; search outcomes unmeasured |
| Technical SEO | 9 | Local export verified; live CDN and indexing unverified |
| Internal linking | 9 | Relevant routes and reciprocal link verified; sitewide fragment audit limitation remains |
| Mobile experience | 8.5 | Eight widths and touch emulation passed; no physical device testing |
| Accessibility | 9 | Automated and keyboard checks passed; screen-reader audit remains |
| Performance | 9 | Excellent local lab run; field INP and constrained-device behavior remain unmeasured |
| Privacy | 9.5 | Browser-local architecture and network behavior verified; not a formal privacy certification |
| Production readiness | 8.5 | Build and suites pass; deployment, physical devices and existing tooling advisories remain |

## I Remaining limitations

- Physical Android Chrome, iPhone Safari and real orientation sensors were not available. Windows WebKit and mobile emulation do not replace those checks.
- The viewer requires WebGL 2 and `createImageBitmap`. Context loss can require a browser restart or page reload on some drivers.
- Metadata support is bounded: standard GPano geometry/initial view fields and JPEG IFD0 orientation only. Extended XMP, alternate namespace prefixes, proprietary camera formats and stitching are not supported.
- GPano data outside the first megabyte is ignored. Missing/invalid metadata falls back to the ordinary spherical view and aspect-ratio feedback.
- GPU budgets intentionally trade detail for stability. A 2K sample or reduced texture cannot yield additional genuine detail through a larger screenshot.
- No exhaustive malformed-file fuzzing, long-duration driver memory profiling, physical low-memory device testing or manual screen-reader review was performed.
- Existing `npm audit` findings include `cross-spawn` (critical), `postcss` (high) and the dependency path through `next` (moderate). These predate the added type declarations. The report is retained in `.audit/panorama/dependencies.json`. A repository-wide dependency remediation/Next.js migration is outside this viewer change. The static deployed viewer does not execute Node build tooling, but the build environment still needs remediation.
- The sitewide SEO audit treats vase preset state fragments as missing element IDs. The panorama route and its links passed.
- No deployment, advertising scripts, hosted tours, backend processing or search-ranking claims are included.

## Reproduce the verification

Run `npm run build`, then `node scripts/audit-server.mjs out 4199`. Set `PANORAMA_URL=http://127.0.0.1:4199` and run `npm run test:panorama:browser` and `node scripts/panorama-performance.mjs final`. Browser scripts use the locally installed browser paths; set `CHROME_PATH` when Chromium lives elsewhere. `npm test`, `npm run lint` and `npm run typecheck` use the repository's existing commands.

## Complete file inventory

| File | Change | Purpose |
| --- | --- | --- |
| `app/360-image-viewer/page.jsx` | Modified | Server-rendered page, metadata, breadcrumb, educational content and related tools |
| `app/360-image-viewer/panorama.css` | Created | Scoped responsive workspace styles and both shared themes |
| `components/PanoramaViewer.jsx` | Modified | Existing entry point delegates to the typed workspace |
| `components/panorama/Workspace.tsx` | Created | Input lifecycle, camera controls, diagnostics, samples and export UI |
| `components/panorama/engine.ts` | Created | Typed Three.js shader renderer, interactions, export and disposal |
| `components/panorama-engine.js` | Removed | Superseded by the typed renderer; projection approach retained |
| `lib/panorama/model.ts` | Created | Validated camera/image/export state, signatures and metadata |
| `lib/panorama/images.ts` | Created | Bounded image decoding and retained procedural illustration |
| `lib/panorama/content.mjs` | Created | Fifteen server-rendered FAQ answers |
| `components/stl/engine.js` | Modified | Explicit Float32Array sample return for newly available Three.js types |
| `package.json` | Modified | Panorama test/audit commands and development type declarations |
| `package-lock.json` | Modified | Locked Three.js development types and their dependencies |
| `tests/panorama.test.mjs` | Created | Eleven validation, format, metadata, budget, asset and SEO tests |
| `tests/analytics.test.mjs` | Modified | Scans new panorama directory for generic download tracking |
| `tests/contact.test.mjs` | Modified | Excludes generated audit/browser files from source-only contact assertions |
| `scripts/panorama-assets.mjs` | Created | Reproducible download and optimization of CC0 sample assets |
| `scripts/panorama-browser.mjs` | Created | Primary browser regression, accessibility, export, SEO and resource checks |
| `scripts/panorama-edge-browser.mjs` | Created | Browser engines, touch, permissions, drag/drop and unavailable WebGL checks |
| `scripts/panorama-performance.mjs` | Created | Configured Lighthouse measurement with invalid-run rejection |
| `seo-audit-results.json` | Modified | Actual sitewide static export SEO audit |
| `docs/panorama-delivery.md` | Created | Requested audit, implementation, verification and limitations report |
| `public/panoramas/entrance_hall-thumb.webp` | Created | Lightweight sample thumbnail |
| `public/panoramas/entrance_hall.jpg` | Created | Optimized 2048 by 1024 spherical photo sample |
| `public/panoramas/kloofendal_48d_partly_cloudy-thumb.webp` | Created | Lightweight sample thumbnail |
| `public/panoramas/kloofendal_48d_partly_cloudy.jpg` | Created | Optimized 2048 by 1024 spherical photo sample |
| `public/panoramas/modern_buildings_2-thumb.webp` | Created | Lightweight sample thumbnail |
| `public/panoramas/modern_buildings_2.jpg` | Created | Optimized 2048 by 1024 spherical photo sample |
| `public/panoramas/sources.json` | Created | Source URL, license and dimension provenance |
| `.audit/panorama/after-empty.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/baseline.json` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/before.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/browser-compatibility.json` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/browser-results.json` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/build.log` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/bundle-after.json` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/Chromium-mobile-emulation.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/dark-1440.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/dark-320.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/dark-390.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/dark-768.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/dependencies.json` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/deployment-tests.log` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/failure.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/Firefox.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/fisheye.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/light-1440.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/light-320.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/light-390.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/light-768.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/lighthouse-after-desktop.json` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/lighthouse-after-mobile.json` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/lighthouse-before-desktop.json` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/lighthouse-before-mobile.json` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/lighthouse-final-desktop.json` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/lighthouse-final-mobile.json` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/lint.log` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/Microsoft-Edge.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/missing-crop.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/performance-after.json` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/performance-before.json` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/performance-final.json` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/planet.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/preset-1920x1080.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/preset-2560x1440.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/preset-3840x2160.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/projection-fisheye.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/projection-perspective.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/projection-planet.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/recovered.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/types.log` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/unit-tests.log` | Created | Raw measurement, audit result or command log |
| `.audit/panorama/view-1280.jpg` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/view-1280.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/view-square.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/viewport.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/WebKit-desktop-engine.png` | Created | Verification screenshot or decoded export fixture |
| `.audit/panorama/final-review.log` | Created | Passing final contact, analytics and panorama regression checks |
