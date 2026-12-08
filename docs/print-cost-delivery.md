# ThreeMelo printing cost calculator — implementation report

Implementation and verification: 7–8 December 2026. Canonical URL preserved: `https://threemelo.com/3d-printing-cost-calculator/`. Changes are left in the workspace for review; nothing was committed or deployed.

## A. Executive summary

Rebuilt the calculator around a typed, independently tested calculation engine. Quick Estimate covers material and electricity. Advanced Pricing adds ownership, active labor, material waste, selected failed-attempt costs, selling expenses, fees, markup, target net margin, fixed prices, optional tax and explicit batch allocation. Import Print File reviews local STL or plain-text G-code data before applying it to the same editable inputs.

The interface keeps ThreeMelo's existing typography, purple accents, light/dark tokens, navigation and consent behavior. Desktop uses a roughly 60/40 input/results layout with a bounded sticky sidebar. Mobile uses a single column and compact result summary. Advanced settings use native disclosure controls; charts have a matching textual breakdown. Result announcements are debounced.

Up to 16 material rows, editable density references, sourced MK4S power presets, custom printer profiles, named local projects, five illustrative examples, copy, CSV and downloadable internal/customer PDFs are implemented. Customer quotation details and imported files are not saved to history. All processing remains client-side. No dependencies, backend, accounts, paid services, advertising or new tracking scripts were added.

## B. Files and architecture

### New application files

| File | Responsibility |
| --- | --- |
| `lib/print-cost/types.ts` | Input, result, material, quote, project and profile types. |
| `lib/print-cost/engine.ts` | Defaults, shared input bounds, runtime validation, pure cost/pricing calculations and currency formatting. |
| `lib/print-cost/presets.ts` | Referenced material densities, manufacturer power assumptions and illustrative examples. |
| `lib/print-cost/import.ts` | STL analysis adapter, metadata-only G-code parser, unit/mass conversion and resource limits. |
| `lib/print-cost/storage.ts` | Versioned, validated local projects/profiles; 20 of each maximum. |
| `lib/print-cost/transfer.ts` | Validated versioned numeric fragment transfers. |
| `lib/print-cost/exports.ts` | Shared report data, readable summary, CSV injection protection and safe downloads. |
| `lib/print-cost/pdf.ts` | On-demand, local, paginated PDF generation with Unicode-capable canvas typography. |
| `components/print-cost/Studio.tsx` | Modes, inputs, project/profile lifecycle, exports and quotation settings. |
| `components/print-cost/Fields.tsx` | Labeled fields, accessible validation, checkboxes and disclosure sections. |
| `components/print-cost/Results.tsx` | Authoritative live results, real cost chart, insights and delayed announcements. |
| `components/print-cost/ImportPanel.tsx` | Lazy file-import UI, progress, cancellation, errors and review/apply workflow. |
| `components/print-cost/import-worker.ts` | Isolated file processing with worker cleanup and cancellation. |
| `components/print-cost/Guide.tsx` | Server-rendered educational material and 14 visible FAQs. |
| `app/3d-printing-cost-calculator/cost.css` | Page-scoped responsive styling; no global CSS changes. |

### Modified existing files

- `app/3d-printing-cost-calculator/page.jsx`: compact hero, new studio/guide, metadata and matching structured data.
- `components/PrintCost.jsx`: compatibility entry point for the new typed studio.
- `components/STLVolume.jsx`: reviewed solid-weight/volume/density transfer link.
- `components/GcodeViewer.jsx`: reviewed available weight/density/duration transfer from its export panel.
- `lib/gcode/metadata.mjs`: prevent later silent-mode time from replacing normal-mode time; recognize Bambu/Orca total duration. A regression test covers this cross-tool integration fix.
- `lib/catalog.mjs`: accurate calculator description and G-code/PDF formats; six relevant cards retained under the repository's six-card limit.
- `package.json`: `test:cost:browser` and `audit:cost:performance` commands; dependency list unchanged.
- `tests/analytics.test.mjs`: follow the moved download helper while retaining the existing tracker/consent assertions.
- `tests/deployment.test.mjs`: include the extracted server-rendered guide in the existing deployment audit.

Removed: `components/print-cost-worker.js`, superseded by the typed worker. The legacy `lib/print-cost.mjs` remains intact for existing consumers and its seven regression tests. The existing STL parser/topology analysis is reused from `lib/stl/geometry.ts`; no 3D renderer is loaded for costing. The repository has no Tailwind installation, so its existing scoped-CSS and design-token architecture was preserved.

### New verification and documentation files

- `tests/print-cost-engine.test.mjs`, `tests/print-cost-parser.test.mjs`.
- `tests/fixtures/print-cost/`: `prusa.gcode`, `cura.gcode`, `orca.gcode`, `bambu.gcode`, `missing-material.gcode`, `missing-time.gcode`, `malformed.gcode`, `geometry.mjs`, `README.md`. Geometry is authored locally; synthetic comment fixtures cite verified formats rather than redistributing third-party models.
- `scripts/print-cost-browser.mjs`, `scripts/print-cost-edge-browser.mjs`, `scripts/print-cost-performance.mjs`.
- `docs/print-cost-audit.md`, `docs/print-cost-internal-links.md`, this delivery report.
- `.audit/print-cost/` and `.audit/print-cost-*.log`: screenshots, example exports, JSON browser evidence, Lighthouse reports and command logs.

## C. Functionality

| Area | Status | Evidence and scope |
| --- | --- | --- |
| Quick calculator | PASS | Material/electricity/quantity journey; advanced costs excluded without deleting inputs. |
| Advanced calculator | PASS | Ownership, labor, waste/failure, selling expenses, pricing and mode preservation tested. |
| Multi-material printing | PASS | Add/edit/remove rows; separate spool prices; mixed-material unit tests and browser calculation equality. |
| Printer presets | PASS | Search/apply manufacturer-listed MK4S PLA/ABS figures; custom profile save/load/update/rename/delete. |
| Material presets | PASS | 13 editable choices, including custom; density references and explicit estimate limitations. |
| Electricity | PASS | 150 W × 5 h = 0.75 kWh; at 0.15/kWh = 0.1125 before rounding. |
| Depreciation | PASS | 600 / 4,000 h = 0.15/h; five-hour allowance = 0.75. Inclusive manual rate replaces other machine allowances. |
| Labor | PASS | 15 active minutes at 20/h = 5.00; item/job/batch scopes are independent. |
| Failure allowance | PASS | 10 / (1 − 0.10) = 11.111111…; only selected costs repeat. |
| Batch pricing | PASS | 10 × 2 + 10 shared = 30; partial final plate, full-plate material option and actual batch duration tested. |
| Markup | PASS | Cost 10 with 30% markup gives 13. |
| Profit margin | PASS | Cost 10 at 30% margin gives 14.285714…; zero/negative denominators rejected. |
| Selling fees | PASS | Cost 10 + 10% fee + 20% target margin gives 14.285714…; fixed fees apply once per order. |
| Tax and quotation rounding | PASS | Collected tax excluded from profit; tax-inclusive fixed quotes retain the intended customer total. Rounded unit prices reconcile with quantity and quotation totals. |
| STL parsing | PASS | ASCII/binary cube dimensions/volume, malformed/truncated/nonfinite/degenerate/open geometry and size/triangle limits. |
| G-code parsing | PASS | Four source-verified comment formats, per-extruder values, length/volume conversion, missing metadata and invalid/binary rejection. |
| CSV export | PASS | Visible result equality, all input/material/category rows, actual units, quote figures, CSV escaping and formula-injection protection. |
| PDF quotation | PASS | Downloadable PDF; Unicode and multi-page wrapping inspected; customer report data excludes internal costs/profit. |
| Local storage | PASS | Versioned validation, limits, reload, update/rename/delete, destructive-clear confirmation and corrupt/unavailable fallback. |
| Responsive design | PASS | No horizontal overflow at 320, 360, 375, 390, 414, 768, 1024, 1280, 1440 and 1920 px; touch workflow tested. |

All status claims are bounded by the tests described here, not certification for every model, slicer version, browser or business model. Final command/performance evidence is recorded below.

## D. SEO

- Final rendered title: **Free 3D Printing Cost Calculator & Price Estimator | ThreeMelo**.
- Description: **Calculate 3D printing costs for filament, electricity, printer wear and labor. Estimate selling prices, profit margins and batch costs for free.**
- H1: **3D Printing Cost Calculator**, exactly one.
- Canonical: `https://threemelo.com/3d-printing-cost-calculator/`.
- Structured data: WebApplication with accurate free offer and shipped features, existing ToolContext BreadcrumbList, FAQPage matching the 14 visible questions/answers. No ratings or testimonials.
- Existing sitemap inclusion and index/follow behavior preserved. Open Graph and Twitter summary-large-image metadata use the existing social asset.
- The production export returns HTTP 200; trailing-slash convention remains unchanged. Hash transfers do not create competing query-state routes.
- Formulas, two worked cost examples, markup/margin comparison, fee/tax assumptions, batch allocation, material sources and STL/G-code limitations are available in server-rendered HTML. FAQ answers remain in HTML inside native disclosures. No claim of FAQ rich-result eligibility or field ranking improvement is made.

## E. Internal links

The complete source/destination/anchor/reason inventory is in [print-cost-internal-links.md](print-cost-internal-links.md). The main additions are functional inbound estimate transfers from the STL Volume Calculator and G-code Viewer. Eleven relevant tool destinations are woven into explanatory content, with six curated registry cards. Existing support, breadcrumb and category links remain. Browser checks verify the rendered internal destinations against the local production export.

## F. Performance

| Lab metric (median of three runs) | Before | After |
| --- | --- | --- |
| Lighthouse mobile performance | 99 | 95 |
| Lighthouse desktop performance | 100 | 100 |
| Mobile FCP | 759 ms | 1,060 ms |
| Mobile LCP | 1,051 ms | 1,060 ms |
| Mobile TBT | 126 ms | 264 ms |
| Mobile CLS | 0.028170 | 0.000759 |
| Desktop FCP | 265 ms | 385 ms |
| Desktop LCP | 265 ms | 385 ms |
| Desktop TBT | 0 ms | 0 ms |
| Desktop CLS | 0.000378 | 0.001397 |
| Lighthouse accessibility / best practices / SEO, both devices | 100 / 100 / 100 | 100 / 100 / 100 |
| Next build: calculator route JavaScript | 6.09 kB | 20.3 kB |
| Next build: first-load JavaScript | 113 kB | 128 kB |
| Gzip sum of scripts declared in page HTML | 162,018 bytes | 176,284 bytes |
| Uncompressed page HTML | 43,602 bytes | 91,867 bytes |

All runs are retained in `.audit/print-cost/`. Before mobile scores were **100, 96, 99** and desktop **100, 100, 100**. Final mobile scores were **83, 95, 98** and desktop **100, 100, 98**. The mobile median reaches 95, but the 83 run means that threshold was not reached consistently. Mobile TBT ranged from 166 to 712 ms; this remains the main lab performance limitation. Script gzip totals include the declared legacy `nomodule` polyfill and are not a measurement of modern-browser transferred bytes.

Method: three independent Lighthouse runs for mobile and three for desktop, both before and after, against the same local gzip-enabled production-export server and Chromium executable. Mobile uses Lighthouse's default simulated throttling; desktop uses provided throttling at 1440 × 900. Medians are calculated per metric. These are lab measurements, not field Core Web Vitals; field INP is **NOT TESTED** because no field data is available.

The richer calculator increases its route payload. Geometry processing runs in a worker and the import UI and PDF writer load only when requested. No Three.js rendering, external fonts, PDF library or charting dependency was added to the calculator's initial code. Cost graphics use CSS and accessible text. Static content stays server rendered. Build size is reported separately from declared script gzip totals to avoid mixing measurement methods.

An intermediate implementation measured mobile/desktop medians of 89/96. Diagnostics showed substantial style/layout work. The final optimization defers offscreen guide layout with CSS `content-visibility`, uses ordinary paragraph wrapping within that guide, and reuses currency formatters. The guide remains in server HTML, and a browser check scrolls to it and verifies rendering. Intermediate reports are preserved under `.audit/print-cost/pre-optimization/`; the table above uses the complete final three-run series, not selected best runs. Compared with the original smaller calculator, mobile FCP/TBT and payload still regress; the expanded functionality does not come at zero cost.

## G. Verification

| Check | Result | Evidence |
| --- | --- | --- |
| TypeScript | PASS | `npm run typecheck`: registry, floor, main strict project and graph configurations. |
| ESLint | PASS | `npm run lint`, with the repository's existing rules and scope. |
| Full unit regression | PASS | **1,200 tests passed, 0 failed, 0 skipped** in `.audit/print-cost-regression-final.log`. |
| Calculator/parser tests | PASS | **41 tests**: 21 engine/storage/export/transfer tests, 13 parser/integration tests and seven preserved legacy tests. |
| Main browser journeys | PASS | `.audit/print-cost/browser.json`: all six journey groups completed; zero page errors, console errors or external requests. |
| Touch and failure paths | PASS | `.audit/print-cost/edge-browser.json`: four journey groups including update/clear confirmation, missing metadata, clipboard denial, PDF dates and G-code transfer. |
| Microsoft Edge | PASS | Quick/advanced totals, worker G-code import and CSV export; Edge 158.0.4370.61. |
| WebKit | NOT TESTED | The Playwright version expects `webkit-2388/Playwright.exe`, which is not installed. No compatibility claim is made. |
| Existing G-code Viewer regression | PASS | 13 established browser checks in `.audit/print-cost-gcode-regression.log`; final normal-mode transfer is separately covered by the calculator edge journey and unit regression. |
| Accessibility | PASS, tested scope | Zero axe WCAG A/AA violations in dark and light themes; keyboard and touch interactions exercised. |
| Responsive layout | PASS | All ten requested widths, without horizontal overflow. |
| Production build | PASS | Optimized static export completed for all 41 pages; `.audit/print-cost-build-final.log`. |
| PDF artifact inspection | PASS, visual scope | Four-page stress quotation, Unicode business name, wrapped long notes, readable dividers and reconciled unit/subtotal amounts. |
| Deployment / field INP | NOT TESTED | No deployment performed; no field dataset available. |

The repository's existing ESLint configuration checks JavaScript/JSX/MJS; TypeScript files are checked by the strict project typechecks and production build. Existing npm user-config and Next ESLint-plugin warnings remain; they are not build/type errors. Logs may show PowerShell's `NativeCommandError` wrapper for warning output, so the actual exit status and completion lines are the evidence.

Browser checks cover default and edited totals, validation, mode preservation, mixed materials, local projects/profiles, copy and denied-clipboard fallback, both PDF types, long notes, date validation, ASCII/binary STL, four slicer fixtures, missing metadata preservation, cancellation/reset, reviewed transfers, server HTML metadata, links, sitemap, keyboard controls, touch interactions and corrupted/unavailable storage. The separate existing G-code Viewer regression also exercises rendering, controls, playback, source search, exports, recovery, responsive layout and WebGL fallback.

## H. Evidence-based quality assessment and limitations

These are engineering judgments against the requested targets, not external certifications or automatic 10/10 claims.

| Area | Assessment / 10 | Evidence / practical limit |
| --- | --- | --- |
| UI | 9 | Existing brand tokens, compact hierarchy, actual chart values and reviewed desktop/mobile screenshots. No external design review. |
| UX | 9 | Three modes, explicit scopes, reversible review/apply, examples, dirty-state confirmation and local profiles. No observed user study. |
| Functionality | 9 | Core FDM costing, multi-material/batch pricing, imports, history and real exports are implemented and tested. Resin is deferred. |
| Calculation accuracy | 9 | Requested deterministic formulas and adversarial inputs pass; quotation rounding and failed-attempt scopes have regression coverage. Accuracy still depends on supplied assumptions. |
| SEO | 9 | Canonical/indexing/schema/server content and crawlable links verified locally. Search engine results and deployed headers are not measured. |
| Internal linking | 9 | Registry-verified relevant links and two reviewed transfer workflows. No speculative or duplicate indexable routes. |
| Accessibility | 8.5 | Both-theme axe checks, keyboard modes, associated errors, native disclosures and debounced status. Full assistive-technology review and tagged PDFs are not provided. |
| Performance | 8 | Mobile/desktop Lighthouse medians 95/100 and near-zero CLS, with worker processing and lazy imports. Mobile run variability, increased TBT/payload and absent field INP prevent a higher assessment. |
| Code quality | 8.5 | Typed domain modules, pure engine, validated boundaries, shared export data and regression coverage. Existing repo ESLint does not include a TypeScript ruleset. |
| Production readiness | 9 | Production export, typechecks, lint and automated regressions verified; no deployment performed. Deployment-specific headers/CDN behavior remain untested. |

Explicit limitations/deferred features:

1. Optional resin costing is deferred. This is an FDM calculator.
2. The built-in printer catalog intentionally contains only custom settings and source-backed MK4S PLA/ABS consumption profiles. The broader requested example-model catalog is deferred rather than filled with invented power or purchase-price specifications. Custom saved profiles support other printers.
3. STL analysis is limited to 50 MiB / 100,000 triangles for topology. It does not slice, detect every self-intersection, or certify manufacturability. Multi-shell ambiguous volumes are withheld. The optional whole-model material fraction is explicitly approximate.
4. G-code support is verified for the included plain-text metadata patterns, not every export/version. Binary G-code, archives, absent metadata and movement-based precise duration estimation are not implemented. Density/diameter are never invented to fill missing metadata.
5. Failure costing assumes full selected cost for each failed attempt. Fees apply to pre-tax revenue and fixed charges once per batch order. Shipping is embedded in item pricing. Check actual marketplace fee bases and business expenses independently.
6. PDFs visually preserve Unicode by embedding locally rendered pages. They are real downloadable, paginated PDFs, but text is rasterized, not searchable/selectable or tagged for screen readers. Copy/CSV remain text alternatives. Unicode glyph coverage depends on local/browser fonts.
7. Projects/profiles are browser-local and are lost if browser data is cleared. Storage failure falls back to the current session. Customer details and original files are not persisted.
8. No real-device hardware matrix, field INP/CrUX data, formal WCAG certification, deployed SEO inspection or ranking guarantee is claimed.

## Reproduce the checks

```powershell
npm run build
node scripts/audit-server.mjs out 4210
# In another terminal:
npm test
npm run lint
npm run typecheck
npm run test:cost:browser
npm run audit:cost:performance
```

`COST_URL` and `CHROME_PATH` can override the local audit server and browser path. Use `COST_PHASE=before` only on the original implementation; current runs default to `after`.
