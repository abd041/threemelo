# Performance audit

## Measurement protocol

Production static export served locally with gzip by `scripts/audit-server.mjs out 4211`. `scripts/nameplate-performance.mjs` runs Lighthouse three times per device with Chromium 1223; mobile uses Lighthouse’s mobile configuration, desktop uses 1440×900 and provided throttling. Medians below are lab measurements, not real-user Core Web Vitals. No field INP data is available.

| Median | Baseline mobile | Final mobile | Baseline desktop | Final desktop |
|---|---:|---:|---:|---:|
| Performance | 76 | 83 | 100 | 100 |
| Accessibility | 100 | 100 | 100 | 100 |
| Best Practices | 100 | 100 | 100 | 100 |
| SEO | 100 | 100 | 100 | 100 |
| LCP | 797 ms | 1,203 ms | 578 ms | 432 ms |
| CLS | 0 | 0.017711 | 0.000395 | 0.014480 |
| TBT | 1,227 ms | 694 ms | 82 ms | 68 ms |

Baseline evidence: `.audit/nameplate/baseline/`. Final build evidence: `.audit/nameplate/optimized/`, three runs per device. Final mobile scores were 85, 75 and 83; all desktop scores were 100. One final mobile run had LCP 2,735 ms, so the median does not mean every run achieved the LCP goal.

**DOCUMENTED DEVIATION:** The final mobile performance median of 83 misses the 90 target. Desktop performance, Accessibility, Best Practices, SEO, median LCP and CLS meet the requested lab targets. Mobile blocking time remains substantial; the final result must not be described as an unconditional performance pass. The active-panel optimization was verified in the final build and browser workflow, but these measurements do not establish a performance benefit from that individual change.

Earlier measurements are retained in full:

| Earlier run | Mobile / desktop performance | Context |
|---|---|---|
| `.audit/nameplate/final/` | 73 / 69 | Concurrent host load; TBT 1,854 / 874 ms |
| `.audit/nameplate/isolated/` | 92 / 100 | No concurrent builds/tests; mobile LCP 1,147 ms, TBT 248 ms |
| `.audit/nameplate/release/` | 89 / 100 | Later repeat; mobile LCP 2,713 ms, TBT 320 ms |

The final optimized run also avoided concurrent builds and test suites. Host contention and measurement variability affect these results; baseline and final were not captured as a paired A/B experiment on a dedicated machine. The earlier 92 result is not substituted for the final 83. A dedicated low-end-device profile is still needed to isolate main-thread hydration, WebGL initialization and host contention before further optimization.

## Implemented controls

- Geometry, fonts, Boolean operations and print serialization run in a worker; editing is debounced 300 ms and stale revisions cannot enable export.
- Manifold initialization is lazy. Local WASM is 601,953 bytes and its loader 87,465 bytes before transport compression.
- Font parsing caches six fonts; the visual library lazy-loads visible samples and caches at most the 32 bundled faces. All 32 font files total 7,305,504 bytes, **not** downloaded on initial page load.
- Latest-model storage is bounded to one worker result; inputs, custom fonts, SVG paths and triangles have explicit limits. Worker timeout terminates the stuck computation and exposes retry.
- Three.js preview initializes after the first model, renders on demand, caps DPR at 1.5, disposes geometries/materials/controls/observers, and preserves the camera on edits.
- Settings construct only the active panel, avoiding unnecessary hidden font/gallery/control trees on each edit.
- Original template thumbnails lazy-load. Geometry is not computed for every gallery card during page load.
- Server content remains visible without WebGL. No artificial timer postpones the tool to manipulate Lighthouse.

The browser suite verifies no extra draw calls during an idle interval after camera updates. Generation duration is measured from actual worker processing on the user’s device; it is not a hardcoded speed claim. Browser resource sizes, asset hashes and notices are in `.audit/nameplate/assets.json` and Lighthouse JSON.

## Limitations

These tests do not prove absence of every long-session memory leak. WebAssembly, browser font caching and GPU drivers vary. A full independent memory stress profile and real low-end-device testing remain unverified. Static preview creation still incurs a main-thread WebGL initialization/shader cost. No exact print-time estimator or slicing engine is included.
