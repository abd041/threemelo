# Room planner upgrade — audit and implementation record

Date: 2026-12-07. Scope: existing `/3d-room-planner/` editor only. This is a staged implementation, not a claim that the full requested 10/10 scope is complete.

## Baseline audit (before edits)

Read the route, lazy client boundary, Studio, Inspector, Library, Content, room-engine, room-planner, legacy room module, styles, and both room test files. No repository AGENTS.md found. Production URL could not be retrieved by the web tool; local production output was opened in Chromium 148.0.7778.96. Screenshot: `.audit/room-baseline.png`.

Architecture: Next.js static export; lazy React JSX editor; imperative Three.js renderer with OrbitControls; serializable version-2 meter-based React project state; IndexedDB plus localStorage fallback; legacy unversioned migration. No server/account/API required. Existing editor and core are JavaScript, outside strict TypeScript coverage. New mathematical modules use strict TypeScript; a complete legacy migration is still needed.

| Feature | Baseline classification / evidence |
|---|---|
| Route, SEO, lazy boundary | Working; preserve route, Content, metadata, schemas and surrounding page |
| Rectangle/square/L/polygon area | Working shoelace area; polygon validation partial (misses touching/collinear intersections) |
| Room walls/floor | Partial: triangulated floor and segmented openings; walls centered on interior boundary consume usable area; corner joining primitive |
| Furniture catalog | 51 entries, 6 openings; procedural models partial, many appliances/storage are plain boxes |
| Transform/selection | Partial: numeric controls, single/shift selection, drag/rotate/scale; pointer/orbit race and cancellation weaknesses |
| Camera | Broken aspect ratio in orthographic view; top view only orthographic; room framing ignores polygon/object bounds; controls do not wake idle rendering |
| Wall visibility | Missing cutaway, half and hidden modes |
| 2D | Partial: top-down WebGL, no independent fallback, box selection or wall drawing |
| Measurement | Broken: setMeasuring never sets the flag read by pointer handler |
| Collision | Partial SAT; no concave containment across edges; all surface/wall items exempt; boundary contact incorrectly treated as wall penetration |
| Occupied area | Partial: sums bounding rectangle footprints; double counts overlap and ignores boundary clipping |
| Units | Partial: meters/cm/feet/feet-inches; no mm/inch display; some invalid numeric data silently defaulted |
| Materials | Partial: colors and lighting; finish names primarily colors; no texture/PBR inspector |
| History | Partial: 80-entry history; new/template resets history despite confirmation saying undo restores it; first-save ID not in history |
| Persistence | Partial: request success used before transaction completion; fallback records invisible when IndexedDB becomes available; fallback silently drops older than 24 |
| Exports | Real JSON/CSV/PDF/PNG; PNG pixel ratio can change advertised dimensions and camera aspect restoration lacks finally; PDF inventory overlays plan |
| Templates | 10 editable templates; compact kitchen/dining include invalid overlaps; no unique IDs per instantiation |
| Mobile/accessibility | Partial responsive sheets; numeric inspector; global shortcuts intercept outside editor; no dialog focus trap |
| Resource/performance | Rebuilds full scene on every state/selection/drag; selected line materials leak; endless idle RAF loop; no measured FPS baseline |
| Advanced | Multi-room, custom model import, arrangement, walkthrough missing; defer until core verified |

Baseline checks: `npm test` PASS 1,155/1,155 (93.34 s); `npm run typecheck` PASS; `npm run lint` PASS; `npm run build` PASS (compile 4.3 s, full elapsed not recorded). Existing Next ESLint-plugin warning. Logs `.audit/room-baseline-*.log`. Baseline performance targets are unmeasured, not passing by assumption. Hardware: Intel i7-1255U, 16,835,256,320 bytes RAM, Windows 10.0.26300, Node 24.4.0. Browser is headless Chromium; GPU performance is not representative of physical mobile hardware.

Compatibility: preserve version-2 IDs, type IDs, meters, room shapes, opening wall indices, storage DB `threemelo-room`/`projects`, localStorage `threemelo-room-projects`, prefs and `tm-room` legacy import. Unsupported future versions must be rejected. No new dependencies or external assets planned.

## Verification and remaining scope

Implementation and final results are appended below after testing. No deployment or remote Git operations authorized.

## Implementation delivered in this session

The highest-priority foundation and rendering repairs are implemented, with selected precision, persistence and export improvements. The full requested professional editor remains **partial**. No 10/10 or production-readiness claim is made.

- **Mathematics:** typed geometry module; polygon boundary contacts, touching/collinear intersections, concave footprint containment using polygon difference; occupied footprint union clipped to the room using existing Clipper dependency at 1 μm integer precision. Canonical meters retained, millimeter/inch display and parsing added, rotation normalized, invalid numeric imports rejected. Wall segmentation extracted and tested by conservation of area. Occupied area refers to rectangular catalog footprints, not a detailed silhouette of every mesh.
- **Rendering/navigation:** automatic foreground wall cutaway with threshold hysteresis, all/half/hidden modes, perspective and orthographic isometric/elevations, bounds-based framing and focus, zoom buttons, correct orthographic aspect, useful shadow bias and quality-dependent shadow resolution. Walls sit outside the usable interior boundary. Door/window frames follow their host walls; openings remain actual voids.
- **Furniture:** preserve all 51 catalog definitions and six opening types. Add cabinet panels/handles, refrigerator/oven/sink details and bed pillows. Normalize procedural model bounds to declared width/depth/height with centered floor pivots. This is safe bounding-box fitting, not a complete component-level parametric furniture system; several catalog shapes remain simplified.
- **Interaction:** pointer capture, orbit conflict prevention, pointer-cancel rollback, independent camera/tool effects (changing tools no longer reframes), editor-focused shortcuts, basic dialog focus wrapping, live status region. 3D movement uses transient data and updates existing mesh transforms; it no longer rebuilds the complete React editor and scene on every move.
- **2D:** independent typed SVG floor plan using the same project state, recognizable bed/seating marks, object names, wall dimensions, opening symbols/swing arc, selection, shared move/rotate/scale modes, numeric inspector, panning, zoom/focus, grid, point-to-point measurements. Also the WebGL-unavailable/context-loss fallback. Its selection circles show selection; they are not independently constrained resize handles. There is no second project model.
- **Collision:** retain rotated SAT and vertical intervals; allow rugs and chair/table overlaps; surface objects now require a supporting footprint at their elevation and can collide with solids; add ceiling/wall attachment warnings; fix inward door-clearance orientation. Door warnings explicitly use a conservative rectangular clearance envelope, not an exact swept leaf arc. Chair/table exemptions remain category-based, not detailed component collision.
- **History/storage:** wait for IndexedDB transaction completion, merge fallback records with IndexedDB by latest timestamp, retain all fallback projects rather than dropping older than 24, propagate storage errors, keep the first assigned project ID through undo/redo, save before destructive project replacement, preserve replacement in history, preserve source data on invalid imports. Unknown future versions rejected. Preferences sanitized and optional preference writes tolerate storage denial.
- **Templates:** preserve 10 existing templates, generate fresh instance IDs, repair studio/dining/kitchen overlaps. All 10 pass placement checks, including support and boundaries.
- **Exports:** exact requested PNG pixel dimensions regardless of DPR; camera restoration in `finally`; SVG plan rasterization works without WebGL. Real PDF with plan plus paginated furniture inventory; inventory no longer overlays the plan. Rugs render before furniture and object colors are retained in PDF. JSON and CSV preserved. SVG/GLB export is not advertised or added.
- **Resources:** on-demand RAF instead of perpetual idle polling; input wakes rendering; dispose line materials, unused mesh materials, grid resources, shadows and listeners; reuse models on transforms; cap imports at 200 furniture instances. Existing static export architecture retained.

## File changes and compatibility

Created:

- `lib/room-geometry.ts` — strict typed polygon, wall and camera mathematics.
- `lib/room-persistence.ts` — typed local transaction/fallback service.
- `lib/room-image.ts` — typed local 2D PNG rendering.
- `components/room/FloorPlan.tsx` — shared-state 2D interaction/rendering.
- `tests/room-upgrade.test.mjs` — 11 regression/reference tests.
- `scripts/room-browser.mjs`, `scripts/room-resilience.mjs`, `scripts/room-geometry-browser.mjs`, `scripts/room-performance.mjs` — reproducible browser and benchmark checks.
- This report and `.audit/room*` evidence (logs, screenshots, exports, JSON results).

Modified: `lib/room-planner.mjs`, `components/room-engine.js`, `components/room/Studio.jsx`, `components/room/Inspector.jsx`, `app/3d-room-planner/room.css`, `tests/room-planner.test.mjs`. The existing surface-overlap test now distinguishes an unsupported floating lamp from one placed on a table.

Removed files: none. Added/removed dependencies: none. New external assets: none. Procedural geometry is original project code; existing Three.js (MIT) and Clipper (Boost Software License) dependencies are reused. No copied furniture or competitor assets.

Schema remains version 2 with compatible additive unit choices and optional `created`/`updated` metadata. Strict finite-number checking intentionally rejects malformed values previously coerced or silently defaulted. Valid version-2 roundtrip and unversioned migration are tested. Storage keys and IDs are preserved. A complete typed project schema with stable wall IDs, saved measurements, ceiling/material data and explicit next-version migrations is still outstanding.

The route, `page.jsx`, `Content.jsx`, metadata, canonical URL, structured data, sitemap, robots and unrelated tools are unchanged (verified through Git diff). No remote push, deployment or destructive Git operation performed.

## Test report

| Area | Result | Actual evidence / limits |
|---|---|---|
| Full repository unit suite | PASS | 1,166/1,166; 30.69 s; `.audit/room-final-tests.log` |
| Room-specific regression suite | PASS | 24/24, including 11 added tests; final PDF layering change followed by targeted rerun |
| Strict TypeScript | PASS | `npm run typecheck`; new TS/TSX files included; existing JS is not converted or strictly checked |
| Lint | PASS | `npm run lint`; existing lint config applies JS/JSX/MJS rules; TypeScript checked by compiler |
| Production static export | PASS | `npm run build`; final log `.audit/room-final-build.log`; preexisting Next ESLint-plugin warning remains |
| Integration/E2E | PASS for tested scope | Three browser scripts, 11 grouped checks; actual UI and pointer interactions; JSON evidence in `.audit/room/` |
| Visual verification | PASS for inspected subset | Inspected empty, furnished living, bedroom, kitchen, L room/openings, 2D export, mobile touch screenshot, rendered PDF; further asset-by-asset review remains |
| Mobile | PASS, emulated only | 390px touch catalog/resize/drag/save/JSON+PNG; layout widths 360,390,430,768,1024,1440,1920 have no document overflow |
| Chromium | PASS | Headless 148.0.7778.96, full tested flows |
| Edge | PASS, limited | 158.0.4370.61, editor/2D smoke only |
| Firefox / WebKit / actual Safari / Android / iOS | NOT TESTED | Requested Firefox/WebKit binaries unavailable; no physical mobile devices. No inferred compatibility pass |
| Persistence failure/recovery | PASS | Abort IndexedDB after request success; confirm fallback and restore when DB works; deny all project storage and refuse replacement; invalid import keeps current room |
| WebGL recovery | PASS | Actual `WEBGL_lose_context`, 2D fallback and restoration; initialization denial still permits 2D PNG |
| Export verification | PASS for tested scope | JSON geometry roundtrip; 1280×720 PNG file headers; decoded PDFs using PyMuPDF; two actual rendered PDF pages. No SVG/GLB feature advertised |
| Migration | PASS, limited | Existing legacy unit test and version-2 roundtrip. Malformed/future version rejection covered; no corpus of external historical user files |
| Performance | PASS, bounded benchmark | 0/10/25/50/100/200 side tables; render callback timings and resource counts below. Desktop/mobile FPS targets not certified |

Browser flows include a 5×4×2.8 m room; furniture add/move/rotate/resize/color/duplicate/delete; direct 3D child-mesh selection and drag; 2D pointer drag; undo/redo; save/refresh/import/export; all seven views and four wall modes; inward opening placement; L room 16 m²; failed imports/storage; touch placement and recovery. They do **not** establish every journey/detail in the original brief as complete.

Reproduce after `npm run build`:

```text
node scripts/audit-server.mjs out 4210
node scripts/room-browser.mjs
node scripts/room-resilience.mjs
node scripts/room-geometry-browser.mjs
node scripts/room-performance.mjs
node --test tests/room*.test.mjs
```

`CHROME_PATH` and `ROOM_URL` can override local browser/server defaults. Browser scripts require an installed browser. Generated audit artifacts contain synthetic room fixtures only.

## Before/after and measured performance

| Aspect | Before | After / qualification |
|---|---|---|
| Interior visibility | All foreground walls obstruct editing | Four visibility modes; automatic camera-responsive cutaway |
| Camera | Distorted orthographic projection; stale idle input | Correct aspect, seven directions, bounds fit/focus and demand-render wakeup |
| Furniture | Mostly undetailed primitives; inconsistent exact visual bounds | Added details and normalized physical bounds; many assets still simplified |
| Room accuracy | Interior space consumed by centered wall thickness | Walls offset outward; exact floor/footprint calculations; robust joins still pending |
| Movement | Entire React/scene rebuilt during drag | Existing model transform updates for 3D movement, one history commit |
| Collision | Surface exemption, concave corner-only boundary check | Support/height warnings and polygon containment; detailed support/clearance still partial |
| Measurement | Activation flag never set | Two-point measuring and 2D dimensions; persistent measurement entities remain missing |
| Persistence | Request success before durable commit; fallback masking | Transaction completion, merged fallback, replacement backup and identity-safe history |
| Export | DPR-dependent PNG, overlaid PDF inventory | Exact PNG pixels, no-WebGL plan PNG, separate paginated PDF inventory |
| Mobile | Canvas tied to WebGL; existing sheets | Verified touch SVG editing and local exports; dense toolbar remains |
| Idle | RAF scheduled continuously | No idle draw calls; no self-scheduled idle RAF loop |

Hardware: i7-1255U / 16.84 GB RAM / Windows 10.0.26300; Chromium 148.0.7778.96; Intel Iris Xe via ANGLE D3D11; DPR 1; Balanced quality; 1440×1000 viewport. Side-table stress scene, 20×20 m room. These are **render callback CPU times**, not GPU-complete frame times or guaranteed FPS:

| Objects | Median callback ms | p95 callback ms | JS heap bytes |
|---:|---:|---:|---:|
| 0 | 0.7 | 1.5 | 10,898,975 |
| 10 | 1.3 | 2.8 | 13,474,696 |
| 25 | 3.9 | 6.2 | 16,460,619 |
| 50 | 5.2 | 8.0 | 17,995,096 |
| 100 | 6.0 | 9.6 | 19,622,954 |
| 200 | 6.8 | 10.3 | 28,658,824 |

At 200 objects, 12 complete grid redraw cycles retained exactly 4,018 WebGL buffers, 5 textures and 3 programs before/after. This establishes bounded resource behavior for that exercise, not a long-term leak proof. In the separate browser harness, 200-object full metrics plus all-object collision checks took 93.21 ms on the Node process; avoid treating this all-pairs batch as a 60 Hz operation. Import harness elapsed 239.8–380.3 ms includes file upload/validation and an intentional 200 ms settling delay; it is not a pure load/paint measurement. Full results: `.audit/room/performance.json` and `browser.json`.

The production browser resource snapshot measured 358,735 encoded JS response bytes including shared site scripts and dynamically loaded editor/Three.js. Initial route First Load JS remains approximately 109 kB in Next build output; the route entry changes from 1.62 to 1.64 kB. Baseline full browser transfer bytes were not captured, so a precise bundle delta is NOT MEASURED. Added Clipper use contributes to the lazy editor bundle; no furniture/texture asset downloads were introduced. Baseline and final full-test durations are not comparable performance benchmarks because concurrent workloads differed.

## Evidence-based provisional rating

Scores assess this staged state against the full requested scope; they are engineering judgments, not a certification.

| Category | Weight | Score /10 | Evidence / principal limitation |
|---|---:|---:|---|
| 3D rendering/scene correctness | 12% | 7 | Inspected scenes, cutaway, shadows; comprehensive 51-asset review pending |
| Room geometry/walls | 12% | 6 | Area, concavity, openings verified; robust joins and wall drawing missing |
| Furniture/customization | 10% | 5 | 51 preserved assets, bounded dimensions; many simplified models and no material library |
| Manipulation/snapping | 12% | 6 | 2D/3D drag, numbers, grid/wall snap, undo; no axis gizmos/alignment/grouping |
| Camera/2D synchronization | 10% | 8 | Shared state, independent 2D, seven modes, fit/focus; no box-select/wall editor |
| Collision/analysis | 10% | 7 | SAT/support/concavity/union; conservative door envelope, no complete analysis panel |
| Openings/measurements | 10% | 6 | Actual voids/frames/door arc; no door angle engine or saved measurements |
| Persistence/history | 8% | 8 | Transaction recovery/refresh/roundtrip/history verified; broader project-management edge cases pending |
| Import/export | 6% | 6 | Verified PNG/JSON/PDF; PDF remains a simple footprint illustration |
| Mobile | 5% | 6 | Touch-emulated workflow; no physical-device/pinch/multi-touch certification |
| Performance/reliability | 5% | 7 | 200-object benchmark, idle and resource stability; no broad device FPS certification |
| **Weighted total** | **100%** | **6.73 / 10** | **Incomplete full scope; not 10/10** |

## Durable remaining tasks (next session)

1. **Finish core schema and typing:** migrate Studio/Inspector/catalog/renderer from JS; define full Project/Entity/Wall/Opening/Measurement types and next-version migrations; replace indexed walls with stable IDs; validate all metadata/material fields. Expand historical-file fixtures.
2. **Room construction:** implement U shape, click-to-draw walls, draggable endpoints, per-wall length/thickness, insertion/deletion with attachment remapping, robust diagonal/concave joins and ceiling geometry. Resizes that invalidate openings currently reject the edit and keep the old room; implement retained invalid-opening warnings without losing entities.
3. **Precision manipulation:** axis and rotation gizmos, true resize handles, box/multi-touch selection, copy/paste, hide/show, grouping, align/distribute, constrained elevation; apply strict-placement policy to every numeric/keyboard operation (currently primarily drag completion). Locked-object enforcement across every inspector/action also needs review.
4. **Snapping:** edge/center/corner/surface targets, visible guides and stable hysteresis; 3D pointer drop currently adds at the default center, not the catalog drop coordinate. Fix placement at the actual drop point.
5. **Furniture quality:** detailed recognizable bathroom/appliance/round/sectional assets; per-item limits, material channels, placement metadata, ceiling support; preserve component thickness on resizing. Current fitting scales details and uses rectangular collision footprints. Add automated bounds/pivot checks for every catalog item and visual catalog review.
6. **Doors/windows:** hinged leaves, double-door and sliding-specific behavior, hinge/angle/material controls, glass; exact swept clearance and consistent symbols. Current double-door clearance is conservative; there is no animated leaf. Add editable wall-attached frames and persistent invalid-attachment warnings.
7. **Measurements/analysis:** saved measurement entities, endpoint snapping, object/wall clearances, walkway analysis and an analysis panel exposing union/remaining area, perimeter and volume. 2D name/dimension toggles and zoom-invariant annotation sizing remain incomplete.
8. **Materials/templates:** physically scaled local texture/PBR library, ceiling and subcomponent controls; previews and required missing templates (minimal living, kids, large kitchen, bathroom, studio variants). Current 10 templates are validated, not the requested 16.
9. **Persistence edge cases:** test active-project rename/delete versus autosave, concurrent tabs and delayed saves during undo/new/open; strengthen fallback deletion so an unavailable backend copy cannot later reappear. Add backups/recovery versions and per-record corruption isolation. Browser storage remains subject to user clearing/eviction.
10. **Export completeness:** PDF opening/dimension symbols and better text/footprint labeling; optional SVG/GLB only when fully implemented. PDF cannot represent every 2D annotation, does not use architectural scale, and uses ASCII text. Add every requested resolution/page-size verification and independent exported geometry reopen tests where applicable.
11. **Mobile/accessibility:** simplify dense toolbar, correct room/edit sheet semantics when an item is selected, native pinch/two-finger pan in SVG, touch rotate/resize handles, virtual-keyboard/landscape tests, full axe/keyboard/dialog audit. Do not infer hardware support from emulation.
12. **Optimization/QA:** broad-phase spatial index for full collisions, shared geometries/instancing, offscreen render suspension, sustained 100/200 mixed-asset manipulation and heap/GPU telemetry; physical desktop/mobile FPS; real Firefox/Safari/iOS/Android. Verify all imports/exports/template scenes and every acceptance-checkbox requirement, not only the tested flows.
13. **Advanced features:** multi-room, user asset imports, auto arrangement and first-person walkthrough are **DEFERRED**, not implemented. Add only after core acceptance passes.

No fake controls or placeholder exports were added. Remaining functionality above is not marked complete. The application remains frontend-only, account-free, and local to the browser.
