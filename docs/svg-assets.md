# SVG converter assets and third-party notices

The eight SVG samples in `public/examples/svg/` are original geometric designs written for ThreeMelo. The keychain social/preview illustration projects triangles from the actual conversion engine, alongside its original filled outline. It is not a stock image or an AI-generated approximation. `npm run assets:svg` regenerates the SVGs, WebP preview and 1200 × 630 PNG social image. The script uses the existing installed Sharp dependency for offline rasterization; application users do not load Sharp.

New pinned runtime dependencies:

- `clipper-lib@6.4.2`: planar clipping/fill-rule unions, Boost Software License 1.0. Includes a JSBN subset by Tom Wu with its own permissive notice. Source: https://github.com/junmer/clipper-lib .
- `@xmldom/xmldom@0.9.12`: worker-safe XML parsing and serialization, MIT. Source: https://github.com/xmldom/xmldom .

New development-only dependency: `@types/clipper-lib@6.4.0`, MIT declarations. Existing Three.js (MIT) supplies SVG paths, triangulation and the optional viewer. No remotely loaded geometry or rendering service is used.

Distributable notices are kept in `public/licenses/svg-converter.txt`, including the XML parser's installed license and existing Three.js license. Upstream license copies are retained in installed packages and the lockfile pins exact dependency artifacts. The Clipper release is old; its use is confined to bounded worker inputs and analytical regression tests, not treated as proof of security by itself.
