# Calculator internal links

The canonical destination remains `/3d-printing-cost-calculator/`. All listed destination paths exist in the published route registry. Browser verification checks the calculator's rendered internal links for HTTP 200 on the production export. Transfer URLs use a versioned fragment, not query parameters; only numeric estimates and a fixed source identifier are encoded. No model data, filenames, customer names or quote details enter those URLs.

## Inbound workflow changes

| Source | Destination | Anchor | Reason |
| --- | --- | --- | --- |
| `/stl-volume-calculator/`, loaded results | `/3d-printing-cost-calculator/#estimate=…` | Estimate your 3D printing cost | New results link sends solid-weight estimate, cm³ and density for review. The receiving page explicitly distinguishes solid weight from slicer consumption. |
| `/gcode-viewer/`, export panel | `/3d-printing-cost-calculator/#estimate=…` | Calculate printing cost | Existing link gains a reviewed transfer of available estimated grams, density and normal-mode/total slicer duration. Movement-only time is excluded. |

Existing inbound links from conversion pages, STL Viewer, product generators, home workflows and related-tool cards remain. No unrelated pages were edited merely to add links.

## Calculator contextual outbound links

These replace or reposition the old unstructured related-link list. The destinations already existed on the old page; the surrounding explanations and some anchors are new.

| Source section | Destination | Anchor | Reason |
| --- | --- | --- | --- |
| Batch printing examples | `/3d-keychain-generator/` | 3D Keychain Generator | Explain artwork/setup versus per-item finishing for a sellable product. |
| Batch printing examples | `/3d-nameplate-generator/` | 3D Nameplate Generator | Explain personalization and shared design work. |
| Batch printing examples | `/3d-vase-generator/` | printed vase design | Contrast long machine time with active assembly labor. |
| STL estimation | `/stl-volume-calculator/` | STL Volume Calculator | Inspect dimensions and solid volume before costing. |
| STL estimation | `/stl-viewer/` | STL Viewer | Inspect geometry before relying on enclosed volume. |
| Model preparation | `/svg-to-stl/` | SVG to STL Converter | Prepare vector-based parts before slicing. |
| G-code metadata | `/gcode-viewer/` | G-code Viewer | Inspect supported toolpaths separately from cost metadata. |
| Other printable projects | `/lithophane-maker/` | Lithophane Maker | Prepare a photo-based model, then slice it. |
| Other printable projects | `/3d-cookie-cutter-generator/` | 3D Cookie Cutter Generator | Prepare another relevant printable product. |
| Model format preparation | `/obj-to-stl/` | OBJ to STL Converter | Convert an existing source format before slicing. |
| Model format preparation | `/3d-model-viewer/` | 3D Model Viewer | Inspect other model formats. |
| Support | `/contact/` | contact page | Retain the existing support route. |

Breadcrumb links to Home and Tools and the category link remain. The shared related-tools component renders six cards, respecting the repository's six-card constraint: SVG to STL Converter, STL Viewer, STL Volume Calculator, G-Code Viewer, 3D Vase Generator and 3D Keychain Generator. The keychain card replaces the former logo-generator card; its destination already had a text link on the original page. Each card uses the registry icon and description.

## External reference links

Density references point to Simplify3D's material properties table and eSUN's material guide. The two MK4S consumption presets link to Prusa's manufacturer product page. No price lookup, exchange-rate service, advertising script or external calculation service is added.
