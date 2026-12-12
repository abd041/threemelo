# STL to OBJ SEO audit

12 December 2026 · Static production export on localhost

## Findings

The [sitewide audit](.audit/stl-to-obj/seo.json) passed. It checked 36 sitemap URLs including 30 tools, six core pages and 158 rendering assets. There were zero broken URLs, duplicate URLs, canonical mismatches, orphans, noindex pages or reported errors. Robots and XML were valid. The [JavaScript-disabled browser inspection](.audit/stl-to-obj/integration.json) verified the converter directly. Live CDN redirects, crawling, rankings and field metrics remain unverified.

| Signal | Evidence on the exported route |
|---|---|
| Response | Direct HTTP 200 at /stl-to-obj/ with the existing trailing slash |
| Title | STL to OBJ Converter – Free Online \| ThreeMelo |
| H1 | Free online STL to OBJ converter, exactly once |
| Canonical and Open Graph URL | https://threemelo.com/stl-to-obj/ |
| Robots | index, follow. Included in sitemap.xml |
| Description | Convert STL to OBJ privately in your browser. Inspect 3D models, batch convert, adjust units and normals, verify geometry and download OBJ files or a ZIP. |
| Social | OG title “STL to OBJ Conversion Studio”, website type and 1200 × 630 image at /social/stl-to-obj.png. Twitter summary_large_image uses the same image |
| Structured data | Exactly one each of WebApplication, BreadcrumbList and Organization. The zero-price USD Offer and DesignApplication category describe the actual browser tool |
| Visible content | 18 FAQ disclosures, 12 guide headings, instructions and workflow links in server-rendered markup. Zero nofollow anchors in the converter |

The established search title and H1 remain aligned with the site and route tests. The old description centered on optional merging. Updated copy introduces preview, batch, units, normals, verification and ZIP. The shared pageMetadata helper, canonical policy, brand image and ToolContext breadcrumb remain active. A single application node identifies the URL and browser requirements. Shared site markup supplies Organization. There are no invented ratings, review totals, awards, keyword tags or FAQ rich-result claims. Visible answers remain available without FAQPage markup.

## Content and navigation

The tool appears above the guide. Text covers the format distinction, unitless coordinates, scale and axis examples, exact versus tolerance welding, flat and smooth normals, output size, inspecting OBJ files, batch errors, diagnostics, privacy and browser limits. Binary and ASCII share one answer. Cancellation and ZIP behavior have their own answer. No search-volume research is implied.

The [baseline anchor list](.audit/stl-to-obj/baseline-browser.json) includes global navigation, STL/OBJ/GLB viewers, the converter hub, reverse conversion and contact. Updated contextual links favor mesh inspection and printing. The [final direct-link check](.audit/stl-to-obj/integration.json) verified all 11 distinct converter destinations with redirects disabled. The site audit additionally checked fragments and homepage reachability.

| Purpose | Direct destinations |
|---|---|
| Home, category and support | / · /tools/#file-converters · /contact/ |
| Inspect models | /stl-viewer/ · /obj-viewer/ · /3d-model-viewer/ |
| Convert | /obj-to-stl/ · /glb-to-stl/ · /svg-to-stl/ |
| Plan a print | /stl-volume-calculator/ · /3d-printing-cost-calculator/ |

Existing discovery from the homepage, tools index, STL Viewer, OBJ Viewer, universal model viewer and reverse converter was preserved. A contextual STL Volume Calculator link was added. The shared related cards use icon, name and description. No new competing route or unrelated page migration was introduced. The studio provides a normal OBJ Viewer link and explicit download/open instructions to avoid persisting a user's model for navigation.

## Release follow-up

After a separately authorized deployment, check the live HTTP response, social image, canonical, robots and sitemap against this export. Monitor actual search performance and field Core Web Vitals before drawing conclusions. See the [test report](STL-TO-OBJ-TEST-REPORT.md) for local Lighthouse results.
