# Graph calculator internal-link report — 2026-11-29

Canonical: `https://threemelo.com/3d-graphing-calculator/`.

Evidence: `.audit/graph/edge-browser.json`, production static HTML and registry inspection. HTTP results below are from the local production export served on port 4186, **not the deployed domain**. External production access failed with `ERR_NETWORK_ACCESS_DENIED`; web-tool access also failed.

## Incoming inventory

| Source | Placement / anchor | Destination | Local HTTP |
|---|---|---|---|
| `/` | Shared directory, “3D Graphing Calculator” | `/3d-graphing-calculator/` | 200 |
| `/tools/` | Creative & developer tools category, “3D Graphing Calculator” | Same canonical route | 200 |
| `/tools/#creative-and-developer-tools` | Existing category fragment, not a separate category page | Same canonical route | 200 for `/tools/` |
| `/3d-css-transform-generator/` | Existing related-tool card, “3D Graphing Calculator” | Same canonical route | 200 |
| `/3d-vase-generator/` | Existing contextual related section, “3D Graphing Calculator” | Same canonical route | 200 |
| `/3d-model-viewer/` | Existing related section, “3D Graphing Calculator” | Same canonical route | 200 |
| `/3d-text-generator/`, `/3d-logo-generator/` | Existing registry-driven related links | Same canonical route | Existing routes; full-site build/tests pass |

The first five source pages were explicitly fetched and checked for the graph link and their own correct canonicals. Header navigation also exposes the shared tool registry. No new site-wide navigation or unrelated tool behavior was necessary. The calculator is reachable directly from the homepage and directory; no orphan-page issue was found. There are no existing dedicated mathematical guides in this checkout to link from.

## Outgoing inventory

| Anchor | Destination | Purpose | Local HTTP |
|---|---|---|---|
| Home | `/` | Breadcrumb | 200 |
| Tools | `/tools/` | Breadcrumb / discover tools | 200 |
| 3D CSS Transform Generator | `/3d-css-transform-generator/` | Rotation, perspective and coordinate-transform exploration | 200 |
| 3D Vase Generator | `/3d-vase-generator/` | Practical parameterized shape design | 200 |
| 3D Model Viewer | `/3d-model-viewer/` | Inspect exported mathematical surface meshes | 200 |
| contact page | `/contact/` | Bug reports and support | 200 |
| Existing support email | `mailto:` destination from `lib/site.mjs` | Support | Not an HTTP route |

The three tool destinations appear both in explanatory prose and the related-tools cards. This deliberate contextual/card repetition supports two different reading paths; the previous extra text-only related list was removed. Unrelated text/logo generators were removed from this calculator’s outgoing registry recommendations. Existing incoming links were retained.

All route links are crawlable HTML anchors (Next Link for page/editorial navigation). All tested destination canonicals use `https://threemelo.com/` and trailing slashes. The local static server redirects the calculator’s slashless path with HTTP 308. `next.config.mjs` retains `trailingSlash: true`; the production hosting redirect must still be checked after deployment.

The sitemap contains the clean calculator URL exactly once, with no graph fragments, query configurations or invented last-modified date. Robots allows crawling. No broken outgoing page link was found in the browser audit. The future content opportunities are in `graph-content-roadmap.md`; none were published as thin pages.
