# ThreeMelo graphing audit — 2026-11-29

## Baseline evidence

Inspected the route, GraphEditor, graph-engine, graph utilities and tests; shared layout, tokens, registry, navigation, related links, analytics, SEO, sitemap, robots and static-export configuration before implementation.

- `npm test`: 398/398 passing.
- `npm run lint`, `npm run typecheck`, `npm run build`: passing. Build log: `.audit/graph-baseline-build.log`. Route 5.86 kB; first-load JS 113 kB (Next build estimates, excluding deferred Three.js).
- Chromium screenshots at 360, 390, 768, 1024, 1440, 1920: `.audit/graph/baseline-*.png`. No horizontal overflow or page exceptions in that baseline run. This is browser emulation, not physical devices.
- Live URL could not be opened through web tooling; a separate browser request is recorded in delivery evidence. Do not equate local checks with production validation.

## Findings

1. **Existing functionality:** explicit height fields and parametric surfaces; four presets; bounded 10–150 resolution; independent two-variable domain; z-up orbit camera; combined grid/axes toggle, wireframe, fit, PNG. React/Next static export and lazy Three.js are suitable foundations.
2. **Defects:** no expression identity or multi-graph state; errors clear statistics although the old mesh remains; no explicit stale-preview label; no WebGL context-loss recovery; empty rendering has no analytical fallback.
3. **Mathematics:** parser is allowlisted and avoids code execution, but lacks explicit nesting/AST budgets, multiple-argument functions and common notation. Undefined vertices are skipped, but finite samples on opposite sides of a pole are joined. Degenerate pole triangles are retained. Nonindexed triangles produce faceted normals. No implicit, curves, points or contours.
4. **SEO:** canonical, slash policy, static educational HTML, robots and sitemap are sound. Sitemap deliberately omits fabricated timestamps. H1/title differ from requested intent; content is short, FAQ says implicit plotting is unsupported. WebApplication lacks stable identity and detailed capabilities; no page Twitter metadata.
5. **Usability:** narrow legacy settings layout, four plain preset buttons, no equation preview, keypad, history, sharing or persistence; no projection or camera-plane controls. Existing touch controls capture canvas gestures.
6. **Accessibility:** labels and basic status announcements exist. No numerical alternatives, inspection, keyboard camera controls or independent axis labels. Automated baseline accessibility score has not been measured; no conformance claim.
7. **Performance:** synchronous sampling; rebuilding mesh also moves camera; renderer schedules continuous animation even when idle. Typed output is good; geometries/materials/controls/observer are disposed. No job cancellation, memory stability measurement or bounded high-resolution export.
8. **Links:** directory/home registry exposes the tool; CSS Transform and Vase provide incoming links. Registry outgoing links include unrelated text/logo tools. Relevant Model Viewer, Vase and CSS Transform routes exist. No separate math category or published math guides found.
9. **Privacy:** existing consent-gated GTM and event allowlist; sanitized page location excludes hash/query. Preserve that path and never track input content.

## Architecture to implement

Pure allowlisted parser; independent samplers for surfaces, curves, tetrahedral implicit extraction and points; contours on valid sampled triangles; validated versioned workspace; worker orchestration with cancellation and result reuse; on-demand Three.js renderer using mathematical XYZ directly with Z-up cameras; separate expression controls, appearance/export controls, preset gallery and server-rendered reference content. Retain compatibility exports from `lib/graph.mjs`. No runtime dependency additions. Limit graphs and all allocation inputs. Preserve last valid geometry with an explicit stale indication. Build static SVG thumbnails from sampled geometry.

## Baseline engineering assessment

These are subjective repository assessments, not Lighthouse scores: UI/UX 4/10; mathematical reliability 5/10; functionality 3/10 against this brief; on-page SEO 5/10; content 3/10; linking 5/10; technical SEO 8/10; performance 5/10; accessibility 5/10; code quality 5/10. The small original implementation is functional within its limited scope; the scores reflect missing safeguards and capabilities rather than measured production failures.
