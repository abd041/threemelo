# Book mockup studio audit

The initial implementation used Next.js static export, a client-side JSX editor and a dynamically imported Three.js engine. The existing public route was `/book-cover-mockup-generator/`, with trailing slashes and a self-referencing canonical. No new backend, dependency or hosting service was needed.

## Existing functionality

- Front, back and spine PNG/JPEG/WebP uploads, replacement and removal.
- Paperback and hardcover box geometry, page block, binding dimensions and three trim shortcuts.
- Cover/page/background colors, one lighting intensity control, transparent background and auto rotation.
- OrbitControls, four named camera positions and PNG downloads.
- Consent-aware download analytics, shared favorites/share controls, breadcrumbs and related tools.
- Five FAQs and short server-rendered instructions.

## Gaps found

Artwork always stretched. There was no full-wrap import, cropping, local project configuration, undo/redo, scene gallery, ebook device scene, lighting studio, export aspect-ratio dialog or non-PNG export. The render loop continued scheduling frames when idle. The default was a paperback with a basic generated cover; it had no contact shadows. Exports inherited the preview aspect ratio. Error recovery and device limits were limited.

The project already included Three.js, TypeScript, Playwright, axe and Lighthouse. Its icon approach is local inline SVG and registry symbols; there is no installed general icon package. The upgrade follows that approach and reuses the shared brand tokens, RelatedTools, ToolContext, download tracker, image-header validation and SVG sanitizer.

## Discovery and links

The catalog already marks the book tool as featured, includes it in Product mockups, and provides reciprocal links from box, bottle, mug and T-shirt generators. The homepage featured registry includes it. These paths were preserved rather than duplicated. The existing sitemap and robots configuration already permitted indexing.

## Initial measurements

One baseline Lighthouse run per form factor was captured against the existing production export on a local gzip server. Mobile uses Lighthouse simulation; desktop is unthrottled. These are laboratory measurements, not field Core Web Vitals.

| Measure | Mobile | Desktop |
| --- | ---: | ---: |
| Performance | 73 | 96 |
| Accessibility | 100 | 100 |
| Best practices | 100 | 100 |
| SEO | 100 | 100 |
| LCP | 770 ms | 517 ms |
| Total blocking time | 1793 ms | 167 ms |
| CLS | 0 | 0.00042 |

Raw evidence is in `.audit/book/baseline-mobile.json`, `baseline-desktop.json`, `baseline-performance.json` and `baseline-bundle.json`. The final delivery report contains the post-change results and verification limits.
