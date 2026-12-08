import {SUPPORT_EMAIL} from '../../lib/site.mjs';
export const faqs = [
  ['How do I convert OBJ to STL online?', 'Select an OBJ file or Try Sample OBJ, inspect its geometry, choose binary or ASCII STL, review units and scale, then select Convert OBJ to STL and Download STL.'],
  ['Is this OBJ to STL converter free?', 'Yes. No account, payment or conversion quota is required. File and geometry limits protect browser memory; they are not subscription restrictions.'],
  ['Can I convert OBJ to STL without Blender?', 'Yes. This browser workspace handles supported polygon OBJ files directly. A modeling application is still useful for repairing invalid geometry or triangulating unsupported faces.'],
  ['Does converting OBJ to STL affect model quality?', 'Supported polygon surfaces are triangulated without decimation. Coordinates are rounded to STL float32 precision, and normals are recalculated. Ambiguous or collapsing geometry is rejected. Materials and textures are not transferred.'],
  ['Does STL preserve OBJ textures and materials?', 'No. Standard STL stores triangle surfaces and facet normals, not UV coordinates, textures, colors or MTL material libraries. Keep the original OBJ and its assets when appearance matters.'],
  ['What is the difference between binary and ASCII STL?', 'Both outputs contain the same triangle coordinates. Binary uses 84 header bytes plus 50 bytes per triangle. ASCII expresses facets as readable text and usually requires more memory and storage.'],
  ['Why is my converted STL the wrong size?', 'OBJ and STL do not reliably identify physical units. Confirm the source units, choose the intended target units and check the displayed multiplier. A custom multiplier applies in addition to the unit ratio; keep it at 1 for unit conversion alone.'],
  ['Can I use the converter on Android or iPhone?', 'The interface supports touch and narrow screens in modern browsers with Web Workers. Preview additionally needs WebGL. Device memory and browser capabilities can reduce practical limits; conversion works independently of the preview.'],
  ['Are my OBJ files uploaded to a server?', 'No. File reading, parsing, analysis and conversion run locally in a browser worker. The site may load ordinary resources and consent-controlled analytics, but this tool does not send your filenames, geometry or file contents to them.'],
  ['Does converting OBJ to STL repair the mesh?', 'No. The tool reports supported topology issues but does not close holes, merge shells or reverse faces. Duplicate adjacent or collinear polygon references may be omitted during triangulation with a warning; this does not repair the surface.'],
  ['What is the maximum supported OBJ file size?', '50 MB, defined here as 50 MiB (52,428,800 bytes), with at most one million input vertices and one million output triangles. Faces are limited to 1,024 references, cumulative polygon work is bounded, and estimated STL output is limited to 128 MiB. Available memory may impose lower limits.'],
  ['Why does my converted STL fail in a slicer?', 'Open edges, inconsistent winding, intersecting surfaces, thin walls or unsuitable units can still cause problems. Inspect the STL and repair the source mesh in a modeling application. Passing the supported checks does not guarantee a printable model.'],
];
const related=[
  ['obj-viewer','OBJ','OBJ Viewer','Inspect your source model and its local material assets.'],
  ['stl-viewer','STL','STL Viewer','Check the converted surface, dimensions and orientation.'],
  ['stl-to-obj','STL → OBJ','STL to OBJ Converter','Convert triangle meshes back to Wavefront OBJ.'],
  ['glb-to-stl','GLB → STL','GLB to STL Converter','Start with a supported static binary glTF model.'],
  ['svg-to-stl','SVG → STL','SVG to STL Converter','Turn supported vector outlines into extruded geometry.'],
  ['stl-volume-calculator','VOLUME','STL Volume Calculator','Evaluate volume where mesh topology permits.'],
  ['3d-printing-cost-calculator','COST','3D Printing Cost Calculator','Estimate material, machine time and production costs.'],
];
export default function Content(){return <>
  <article className="oc-guide">
    <h2>How to Convert OBJ to STL Online</h2>
    <ol><li>Select a local OBJ file, or use <strong>Try Sample OBJ</strong> to load a 20-coordinate-unit cube.</li><li>Review the model summary and diagnostics. Rotate, pan and zoom the preview to inspect the triangulated surface.</li><li>Choose compact binary STL or human-readable ASCII STL.</li><li>Preserve coordinates unless you know the source units. If needed, choose both source and target units and review the single combined scale factor.</li><li>Select <strong>Convert OBJ to STL</strong>. Processing runs in a cancellable browser worker.</li><li>Download the STL, then verify its dimensions and geometry in your destination application.</li></ol>
    <p>Changing geometry settings clears the previous download. The preview updates to the geometry intended for export, while the success panel records the applied multiplier and output dimensions. Use Reset workspace to clear the selected model and restore the defaults.</p>
    <h2>What Is an OBJ File?</h2>
    <p>Wavefront OBJ is a text format for describing 3D geometry. Vertex records define positions, and face records connect those positions into polygons. OBJ can also reference texture coordinates, normals, groups and external material libraries. Modeling applications such as Blender and CAD export workflows commonly use it to exchange surfaces.</p>
    <p>This converter reads polygon geometry across objects and groups. Positive and relative negative indices, common slash-separated face references, scientific notation, comments and Windows or Unix line endings are supported. To inspect materials before conversion, use the <a href="/obj-viewer/">OBJ Viewer</a>. Referenced materials and textures are never fetched by this converter.</p>
    <h2>What Is an STL File?</h2>
    <p>STL describes a surface as individual triangles with facet normals. It is widely used as input for 3D printing slicers, but it does not describe printer settings, infill or manufacturing instructions. Standard STL also lacks dependable physical unit metadata and does not retain OBJ materials, textures, object names or groups.</p>
    <p>Binary STL is the default because it is compact and predictable: a cube containing 12 triangles occupies 684 bytes. ASCII STL contains the same surface as readable facet records. Both exports use validated float32 coordinates so the displayed geometry and downloadable surface agree.</p>
    <h2>OBJ vs STL: Key Differences</h2>
    <div className="oc-table-wrap"><table><caption>Geometry and workflow comparison</caption><thead><tr><th scope="col">Property</th><th scope="col">OBJ</th><th scope="col">STL</th></tr></thead><tbody>
      <tr><th scope="row">Surface representation</th><td>Vertices and polygon faces</td><td>Individual triangles</td></tr>
      <tr><th scope="row">Appearance</th><td>UV and material references</td><td>Geometry only in this tool</td></tr>
      <tr><th scope="row">Encoding</th><td>Readable text</td><td>Binary or ASCII text</td></tr>
      <tr><th scope="row">Physical units</th><td>Must be confirmed</td><td>Must be confirmed</td></tr>
      <tr><th scope="row">Typical use</th><td>Model exchange and editing</td><td>Triangle inspection and slicer input</td></tr>
    </tbody></table></div>
    <p>For the reverse workflow, use the <a href="/stl-to-obj/">STL to OBJ Converter</a>. It can reconstruct polygon records from triangles, but cannot recover textures that STL never contained. For a different source format, the <a href="/glb-to-stl/">GLB to STL Converter</a> handles supported static GLB meshes.</p>
    <h2>OBJ to STL for 3D Printing</h2>
    <p>Start by confirming dimensions. A coordinate value of 1 may mean a millimeter, meter or inch depending on the source application. For inches to millimeters, select inches as source, millimeters as target and leave the custom multiplier at 1. The combined factor is 25.4; entering 25.4 again as a custom multiplier would scale twice.</p>
    <p>Read the diagnostics before exporting. Open boundaries and non-manifold edges can prevent a surface from enclosing a usable volume. The <a href="/stl-viewer/">STL Viewer</a> provides a second inspection step. Use the <a href="/stl-volume-calculator/">STL Volume Calculator</a> for topology-qualified volume estimates and the <a href="/3d-printing-cost-calculator/">3D Printing Cost Calculator</a> for material and production estimates. Finally, check wall thickness, orientation and toolpaths in your slicer. Format conversion alone does not make a model printable.</p>
    <h2>Common OBJ to STL Conversion Problems</h2>
    <p><strong>Missing faces or invalid files:</strong> check that the export contains polygon face records and valid vertex references. Curves, points and free-form surfaces are rejected. Re-export as a polygon mesh from your modeling application.</p>
    <p><strong>Complex polygons:</strong> planar concave faces are triangulated with an area check. Non-planar faces, self-intersecting boundaries and numerically ambiguous polygons are rejected rather than guessed. Triangulate or repair those faces in the source application. Repeated and collinear boundary vertices are handled with explicit warnings.</p>
    <p><strong>Missing textures or incorrect size:</strong> texture loss is expected for STL. Preserve the OBJ for appearance-dependent work. For size differences, review the unit pair, custom multiplier and the destination application's import units.</p>
    <p><strong>Open meshes, winding problems and slicer errors:</strong> repair the source rather than relying on conversion. Edge checks use exactly matching exported float32 coordinates, with no tolerance welding. They do not detect every vertex defect, intersecting shell or internal surface.</p>
    <p><strong>Large files:</strong> the 50 MB input limit is unchanged. Extended diagnostics stop at 100,000 triangles and preview at 200,000 triangles; export retains all accepted triangles up to the one-million-triangle limit. ASCII output has a conservative memory estimate and may require choosing binary instead. Cancel, simplify the model externally or retry on a device with more memory.</p>
    <h2>Private Browser-Based File Conversion</h2>
    <p>The browser reads your selected file into a local worker. That worker parses, triangulates, validates, analyzes and writes the STL. A temporary Blob provides the download; changing files or leaving the workspace releases processing and preview resources. This tool does not persist model files in browser storage.</p>
    <p>Local file processing is separate from ordinary website activity. Fonts, scripts and other site resources may load, and existing analytics follow your consent settings. Converter events contain predefined categories, never your filenames or geometry. You can convert without using the canvas if WebGL is unavailable.</p>
    <h2>Frequently Asked Questions</h2>
    {faqs.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}
    <h2>Support for this tool</h2><p>For a bug report or feature request, use the <a href="/contact/">contact page</a> or email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Include your browser and the displayed error; share model files only if you choose to.</p>
  </article>
  <section aria-labelledby="oc-related-title"><h2 id="oc-related-title">Related 3D Tools</h2><p>Continue your project with another local workspace. Download your result and select it in the destination tool.</p><div className="oc-related">{related.map(([slug,icon,title,description])=><a key={slug} href={`/${slug}/`}><span aria-hidden="true">{icon}</span><strong>{title}</strong><small>{description}</small></a>)}</div><p><a href="/tools/#file-converters">Explore the file converter category</a> · <a href="/3d-model-viewer/">Open the universal 3D Model Viewer</a></p></section>
  </>;}
