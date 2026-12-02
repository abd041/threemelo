# ThreeMelo T-shirt studio delivery report

December 2, 2026. Implemented in the existing repository. **Not deployed to threemelo.com.**

## 1. Summary

The T-shirt page now has a dedicated apparel editor, three curved procedural crew-neck fits, artwork baked into front/back fabric textures, high-resolution image and model exports, batch color collections, local projects, editing history and expanded static supporting content. The page remains a frontend-only Next.js static export. No runtime dependency, database, account system, remote artwork processing or paid API was introduced.

## 2. Files created

Application:

- `components/shirt/Editor.tsx` â€” workspace, editing state, history, export and project workflows.
- `components/shirt/Controls.tsx` â€” accessible controls, upload area, color inputs and garment selectors.
- `components/shirt/shirt.css` â€” scoped responsive styles and theme support.
- `lib/shirt/state.ts` â€” versioned project schema, validation, presets and rotation-aware print bounds.
- `lib/shirt/images.ts` â€” local decoding, SVG validation/rasterization and original sample artwork.
- `lib/shirt/image-header.ts` â€” PNG/JPEG/WebP dimension checks before raster decoding.
- `lib/shirt/geometry.mjs` â€” procedural garment surfaces, sleeves, collar, cuffs and hem.
- `lib/shirt/storage.ts` â€” IndexedDB project storage and recovery messages.
- `lib/shirt/fflate.d.ts` â€” narrow typed interface for the existing ZIP codec.
- `public/examples/shirt/{black,white,duo,chest,oversized,transparent}.webp` â€” six actual editor-generated examples.

Verification and documentation:

- `tests/shirt-studio.test.mjs`.
- `scripts/shirt-{baseline,preview,assets,browser,edge-browser,review,performance}.mjs`.
- `docs/shirt-audit.md`, `docs/shirt-assets.md`, this delivery report.
- `.audit/shirt/` â€” screenshots, exported PNG/GLB/ZIP/project files, browser results, command logs and Lighthouse reports.

## 3. Files modified

- `app/t-shirt-mockup-generator/page.jsx` â€” metadata, static instructions, FAQ and structured data.
- `components/ShirtEditor.jsx` â€” lightweight dynamically loaded entry point.
- `components/shirt-engine.js` â€” curved garments, baked artwork, scene controls, exports and renderer lifecycle.
- `components/RelatedTools.jsx` â€” optional icons, enabled on the T-shirt page; other pages retain their existing presentation.
- `lib/catalog.mjs` â€” accurate T-shirt description, supported formats and six related tools.
- `public/social/t-shirt-mockup-generator.png` â€” actual output-based social image.
- `tests/analytics.test.mjs` â€” include the editor's new directory in the existing tracking invariant.
- `package.json` â€” T-shirt browser/performance commands; dependency versions unchanged.
- `.gitignore` â€” exclude local QA browser binaries.

## 4. Existing functionality preserved

Separate front/back uploads; PNG/JPEG/WebP support; aspect-ratio preservation; color and background controls; matte/smoother surface options; print position and scale; camera presets and orbit; optional rotation; shadows; PNG and GLB downloads; watermark-free output; local processing; consent-aware download tracking.

The canonical `/t-shirt-mockup-generator/` route, static-export deployment configuration, global header/footer, theme system, sitemap integration, organization schema, analytics and consent implementation remain intact. No verification or policy files were removed or changed.

## 5. New functionality

- Classic crew, oversized and slim-fit geometry, with visual selectors.
- Five fabric presets, roughness and fabric-detail controls; 15 named colors, editable HEX, recent colors and a saved palette.
- Restricted SVG support, early raster dimension validation, thumbnails, replace/remove actions and optional original samples.
- Independent rotation, opacity, position, scale, alignment, placement presets and export-free guides.
- Six lighting presets, key intensity/direction, ambient light and shadow strength.
- Solid, gradient and genuine alpha-transparent image backgrounds.
- 1024/2048/4096px PNG options and bounded custom dimensions; output is rendered at export resolution.
- Front/back composites, horizontal/vertical layout, spacing and optional labels.
- Textured GLB and sequential batch ZIP exports for up to eight colors, progress, cancellation and restoration.
- IndexedDB save/restore/clear, versioned JSON download/import, grouped undo/redo, reset confirmation and recovery.
- Zoom, fit, fullscreen, keyboard camera alternatives and touch interaction opt-in.

## 6. UI and UX

The desktop workspace keeps a customization rail beside the prominent preview. Mobile places the preview and export actions first, followed by collapsible controls. The interface uses existing ThreeMelo typography, colors, light/dark tokens and focus styling. File, rendering, export and storage feedback is exposed through live status messages.

Camera framing adjusts with viewport changes and garment selection. Fullscreen and touch interaction can be exited, so the canvas does not permanently capture page scrolling. Reset is reversible through Undo; examples are also reversible history changes.

## 7. SEO and content

The existing page has a unique absolute title, description, self-canonical, Open Graph image and Twitter card. There is one H1, a semantic breadcrumb, one application schema and the existing breadcrumb/organization data. The free application has an accurate zero-price Offer and no fabricated reviews or ratings.

The exported HTML contains approximately **1,000 words before the FAQ**, and **1,474 words including the FAQ and support text**, with 12 native disclosure FAQs. Instructions, FAQs and related links were verified with JavaScript disabled. No keyword-variant routes were created.

## 8. Internal links

Contextual links lead to the mug, box, logo and text tools. Six related cards link to book, box, bottle, mug, logo and text workspaces. Tests verified that the page's internal destinations return HTTP 200 on the static build. Existing reciprocal links from related mockup pages were preserved; unrelated pages were not rewritten.

## 9. Accessibility

Native inputs and disclosures, explicit labels, named color choices, focus indicators, live status, keyboard-operable camera buttons, reduced-motion handling and native dialogs are implemented. Keyboard tests exercised slider adjustment, undo, dialog Enter/Escape and focus restoration. Automated axe checks reported **zero WCAG A/AA violations in both light and dark themes**. This is not a substitute for a full manual assistive-technology audit.

## 10. Performance

Three.js and the editor are dynamically split from the page entry. Rendering is on demand except during requested rotation, and pauses when hidden/offscreen. DPR is capped at 1.75. Shader compilation is warmed asynchronously, blank textures use a single pixel, artwork textures are bounded, and image/GPU resources are released on replacement and teardown. No additional runtime package was installed.

The production build reports **110 kB first-load JavaScript for this route**, including **104 kB shared site JavaScript**. The dynamically fetched editor/Three.js chunks are additional; 110 kB is not the total interactive payload.

## 11. Asset sources and licenses

Garments, selector icons, fabric textures, sample artwork and contact shadows are original procedural assets. Gallery and social images come from actual editor exports. No third-party commercial garment model or stock artwork was downloaded. Three.js and its bundled fflate codec are MIT-licensed; existing site fonts use SIL OFL. See [the asset provenance record](shirt-assets.md) for locations and details. Uploaded designs remain the user's licensing responsibility.

## 12. Test results

- `npm run lint`: passed.
- `npm run typecheck`: passed, including the project's four TypeScript configurations.
- `npm test`: **1,054 passed, 0 failed**.
- Final focused unit/invariant run: **56 passed, 0 failed**.
- Main browser suite: **18 check groups passed**, no page errors.
- Final review: **6 additional check groups passed**, including ten-width framing, keyboard behavior, storage failure, static content and no remote requests during editing with analytics denied.
- Widths tested: **320, 360, 375, 390, 430, 768, 1024, 1280, 1440 and 1920px**. No horizontal page overflow; the default garment remains inside the preview at every width.
- Export inspection verified PNG alpha, exact dimensions, real red/blue test artwork on the correct sides, both composite layouts, actual 4096px output and three correctly named PNGs inside the batch ZIP.
- GLB validation inspected its binary header, embedded images, materials and 11 garment meshes, then successfully loaded it through the separate model-viewer workflow.
- Chromium, Microsoft Edge, Firefox, mobile Chromium emulation and mobile WebKit emulation passed initialization, SVG upload, PNG download and local-save checks. Mobile emulations also passed touch-interaction/scroll-mode checks. Firefox required execution outside the restricted process sandbox after crashing before page load inside it.
- Invalid/corrupt/unsafe uploads, oversized raster headers, invalid HEX, invalid projects, unsupported export sizes, batch cancellation, WebGL absence/context loss, local restore after reload and reset recovery were tested.

Physical Android/iOS devices and the shipping Safari application were not available. WebKit emulation is evidence about the browser engine, not a claim of complete real-device Safari validation. Browser storage quota exhaustion and every possible GPU/driver combination were not reproduced.

## 13. Production build

`npm run build` completed with **exit code 0**, producing 41 static outputs under `out/`. Next.js continues to warn about the repository's existing ESLint plugin configuration; it does not prevent the build. The pre-existing npm user configuration also produces an unrelated `timeout` warning. Neither is a new application failure.

No live deployment, remote Search Console inspection or production crawl was performed. The repository's deployable static output is ready for review.

## 14. Measured Lighthouse results

The fixed three-run production-build measurements are recorded in `.audit/shirt/performance.json`, with full per-run Lighthouse JSON. Scores are local laboratory results. They do not establish live-site Core Web Vitals or field INP. 

| Measurement | Mobile median (range) | Desktop median (range) |
| --- | ---: | ---: |
| Performance | **93** (91-95) | **96** (96-96) |
| Accessibility | **100** | **100** |
| Best practices | **100** | **100** |
| SEO | **100** | **100** |
| Largest Contentful Paint | **0.911 s** | **0.348 s** |
| Cumulative Layout Shift | **0.000352** | **0.000356** |
| Total Blocking Time | **333 ms** | **163 ms** |

Earlier exploratory runs varied more widely (including mobile 86 and 95). The table reports the fixed final three-run set, not the best observed run. The main remaining lab issue is startup blocking time; field INP was not measured.

## 15. Remaining limitations

- Procedural garments are substantially deeper and more detailed than the original extrusion, but are **not photorealistic cloth simulations** or manufacturer-specific fits. Sleeve joins and drape remain simplified. Shadows use an original soft contact texture.
- Only three crew-neck fits are offered. V-neck, polo, long-sleeve and sleeve-print controls are intentionally absent.
- Placement uses precise controls and presets; dragging artwork directly over the garment is not implemented. Camera presets switch immediately rather than animating.
- Artwork surfaces are at most 2048px. A 4096px output does not invent additional print detail. SVG is intentionally restrictive: text must be converted to paths, with no embedded images or external resources.
- GLB carries geometry, colors and baked artwork. Background, studio lighting, shadow and procedural bump appearance are not promised to transfer identically to another viewer.
- Projects retain artwork and garment/scene settings; arbitrary free-orbit camera pose and export-dialog preferences are not serialized. Browser saves are device-specific and are not cloud backups.
- The state, image, storage and React code uses strict TypeScript. The Three.js engine and geometry retain the repository's JavaScript convention and receive behavioral tests rather than full Three.js static typing.
- Mobile performance and interaction still depend on browser/GPU resources. Real-device testing, field metrics and a manual screen-reader audit remain outside this local verification.

## 16. Before-and-after quality assessment

The original tool offered an extruded outline with flat artwork planes, short supporting content and basic downloads. The replacement has curved surfaces, independent texture-baked prints, a focused workspace, actual high-resolution/composite/batch exports, persistent projects and much broader verification. Before measurements were limited to repository inspection and screenshots; numeric before scores would be subjective.

These **review scores out of 10 are judgments, not laboratory certifications**:

| Area | Score | Reason |
| --- | ---: | --- |
| UI | 8.5 | Coherent branded workspace, both themes; procedural garment appearance remains a limit. |
| UX | 8.5 | Clear workflow, history and recovery; no direct artwork dragging or persisted free camera pose. |
| SEO | 9 | Static helpful content, accurate metadata/schema and original examples; live indexing not verified. |
| Functionality | 8.5 | Core exports and project workflows verified; deliberately limited garment catalog and print regions. |
| Internal linking | 9 | Six relevant cards, contextual links, preserved reciprocal links, local destinations verified. |
| Performance | 8.5 | On-demand rendering and measured startup improvement; lab variation and field metrics remain. |
| Responsiveness | 9 | Ten widths plus touch emulation verified; physical-device testing still needed. |
| Accessibility | 9 | Zero automated violations and targeted keyboard checks; no full assistive-technology audit. |
| Production readiness | 8.5 | Build/tests pass and static deployment preserved; not deployed or tested on every target device. |

Rendering quality specifically is approximately **7.5/10**: improved procedural construction, with honest limits compared with a professionally captured or simulated garment.

## Reproducing verification

```powershell
npm run lint
npm run typecheck
npm test
npm run build
node scripts/audit-server.mjs out 4193
# In another terminal:
$env:SHIRT_URL='http://127.0.0.1:4193'
npm run test:shirt:browser
node scripts/shirt-review.mjs
$env:SHIRT_PERFORMANCE_RUNS='3'
npm run audit:shirt:performance
```

The browser scripts target the installed QA browser locations on this Windows checkout. `CHROME_PATH` overrides Chromium. The Firefox/WebKit binaries in ignored `.audit/browsers/` are test tooling, not application dependencies or deployment assets. `scripts/shirt-assets.mjs` can regenerate the gallery from the real UI.
