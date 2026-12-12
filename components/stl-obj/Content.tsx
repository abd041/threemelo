const faqs = [
  [
    'How do I convert STL to OBJ?',
    'Choose an STL or sample, inspect it, adjust optional settings, then select Convert selected to OBJ. Review verification and download the result.',
  ],
  [
    'Is this converter free?',
    'Yes. No account, payment or subscription is required. Processing uses your device.',
  ],
  [
    'Can I convert without uploading?',
    'Yes. File reading, inspection, conversion, verification and ZIP packaging run locally in browser workers. The site may load ordinary page assets and consent-controlled analytics, but this studio does not send your files or model names.',
  ],
  [
    'Are binary and ASCII STL supported?',
    'Both are supported, including binary headers beginning with solid and ASCII coordinates in scientific notation. The parser validates structure and rejects malformed geometry.',
  ],
  [
    'Can I convert multiple STL files at once?',
    'Yes. Add several files and use Convert all. Each file is processed sequentially, so one failure does not discard other successful results. Download individual OBJ files or a ZIP of successful outputs.',
  ],
  [
    'Does conversion preserve geometry?',
    'With default settings, the exporter preserves coordinates, triangle count and face order. An independent reader checks the generated OBJ. Scaling, rotation, positioning, tolerance welding and rounding can deliberately change coordinates; the result reports those settings and differences.',
  ],
  [
    'Can conversion restore textures or materials?',
    'No. STL has no standard texture coordinates or material definitions to recover. The converter exports mesh geometry and optional normals, without inventing UVs, colors or materials.',
  ],
  [
    'Can I open the OBJ in Blender?',
    'OBJ is a commonly supported mesh interchange format. Choose OBJ import in your destination software and confirm its axis and scale conventions. This project independently tests output with Three.js OBJLoader; specific Blender, Maya and Cinema 4D versions have not been tested.',
  ],
  [
    'What is the difference between STL and OBJ?',
    'STL stores triangle facets. OBJ stores indexed polygon vertices and can also reference normals, texture coordinates and external materials. This converter retains triangles; it does not reconstruct CAD solids or quad topology.',
  ],
  [
    'Why is my OBJ larger than my STL?',
    'OBJ uses readable numeric text. Binary STL uses fixed-size binary facet records. Shared vertices may reduce text size, while detailed precision and normals can increase it. The result shows actual output size.',
  ],
  [
    'Can I change scale and units?',
    'Yes. Advanced settings let you select both source and target units and add a positive scale multiplier. Units are never inferred. For example, millimeters to meters multiplies coordinates by 0.001.',
  ],
  [
    'Can I change model orientation?',
    'Yes. Use Z-up to Y-up, Y-up to Z-up or X/Y/Z rotation controls. Update the configured preview before exporting. These are rotations that preserve handedness.',
  ],
  [
    'What does merging vertices do?',
    'Exact merging reuses an index for identical coordinates without moving corners. Tolerance welding merges nearby vertices within an explicit distance in output coordinates. It can collapse features or change topology, so it is optional and reports changes.',
  ],
  [
    'What are flat and smooth normals?',
    'Flat normals give each face its geometric direction. Area-weighted smooth normals average incident face vectors at identical coordinates, softening sharp corners. Source-normal mode retains compatible facet directions and replaces invalid or inconsistent ones where a valid face normal exists. Degenerate faces can omit normals.',
  ],
  [
    'Can conversion repair broken STL models?',
    'No. Diagnostics report boundary edges, non-manifold connections, duplicate faces, degenerate triangles and winding problems where checked. The exporter does not fill holes, remove faces or turn a surface mesh into a CAD solid.',
  ],
  [
    'What is the maximum supported file size?',
    'The retained input limits are 50 MiB (52,428,800 bytes) and one million triangles per file. Available memory can impose lower limits. Detailed topology, smooth normals and tolerance welding stop at 100,000 triangles; dense previews use sampled detail while exporting every triangle.',
  ],
  [
    'Can I use this on mobile?',
    'The interface supports narrow screens and touch gestures. Practical model size depends on browser memory and graphics support. If WebGL preview is unavailable, conversion can still work. Desktop emulation is not proof of compatibility with every physical phone.',
  ],
  [
    'How do cancellation and downloads work?',
    'Cancel processing terminates the active worker and stops the batch. Completed files remain available. Retry the selected file or convert the queue again. ZIP entry names are sanitized and made unique.',
  ],
];
export default function Content() {
  return (
    <article className="prose so-content">
      <h2>How to Convert STL to OBJ Online</h2>
      <ol>
        <li>
          <strong>Upload or explore.</strong> Drop one or several STL files, or choose an original sample
          model.
        </li>
        <li>
          <strong>Inspect the mesh.</strong> Rotate, zoom and use standard views. Check dimensions and
          diagnostics.
        </li>
        <li>
          <strong>Configure only what you need.</strong> Defaults keep original coordinates. Advanced mode
          adds units, orientation, normals, welding and precision.
        </li>
        <li>
          <strong>Convert and verify.</strong> Conversion runs in a background worker. Inspect the
          independently parsed exported OBJ and review any warnings.
        </li>
        <li>
          <strong>Download.</strong> Save one OBJ, the successful batch as a ZIP, or a JSON conversion report.
        </li>
      </ol>
      <h2>Powerful STL to OBJ Converter Features</h2>
      <p>
        Keep a queue of models, apply shared settings or override an individual file, and cancel processing
        when needed. The viewport supports perspective and orthographic cameras, solid and wireframe modes,
        bounding boxes and keyboard controls. Original and exported previews share a coordinate frame so scale
        and placement changes stay visible. Smaller models can be compared side by side with synchronized
        cameras; large meshes use tabs and sampled previews to reduce memory use.
      </p>
      <h2>STL vs OBJ — What’s the Difference?</h2>
      <div className="so-table">
        <table>
          <thead>
            <tr>
              <th>Property</th>
              <th>STL</th>
              <th>OBJ</th>
            </tr>
          </thead>
          <tbody>
            {[
              [
                'Geometry',
                'Independent triangle facets',
                'Indexed polygon faces; this tool exports triangles',
              ],
              ['Encoding', 'Binary or ASCII', 'Text records'],
              ['Vertex indexing', 'Corners repeated per facet', 'Reusable one-based vertex indices'],
              ['Normals', 'One declared direction per facet', 'Optional indexed normal vectors'],
              [
                'Textures',
                'No standard UV coordinates',
                'Optional texture coordinates; not recoverable from STL',
              ],
              [
                'Materials',
                'No standard material system',
                'Optional external MTL references; not invented here',
              ],
              [
                'File size',
                'Binary uses 50 bytes per triangle plus header',
                'Depends on vertex reuse, numeric text and normals',
              ],
              ['Units', 'No inherent physical unit', 'No inherent physical unit'],
              [
                'Typical use',
                'Print surfaces and mesh exchange',
                'Mesh editing, rendering and asset interchange',
              ],
            ].map(([a, b, c]) => (
              <tr key={a}>
                <th scope="row">{a}</th>
                <td>{b}</td>
                <td>{c}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Why Convert STL Files to OBJ?</h2>
      <p>
        An STL may be the only available copy of a printed part or scanned surface. OBJ makes that mesh
        available for inspection, editing, shading or rendering in applications that import Wavefront files.
        Blender, Maya, Cinema 4D and game-asset workflows commonly use polygon meshes, but import settings and
        supported features vary. Conversion preserves a triangle surface; it does not recover modeling
        history, make a parametric CAD solid or automatically retopologize it.
      </p>
      <h2>Batch Convert STL Files to OBJ</h2>
      <p>
        Add files together or add more later. Convert all processes one model at a time, with separate success
        and error states. The ZIP contains all currently successful outputs and resolves duplicate filenames
        with numeric suffixes. A failed file remains available for retry. Clear the queue to release the files
        and results from the workspace.
      </p>
      <h2>Understanding Scale, Units and Orientation</h2>
      <p>
        A cube spanning 10 coordinate units does not inherently measure 10 millimeters. If you know its source
        is millimeters, selecting centimeters produces a 1-unit cube; selecting meters produces a 0.01-unit
        cube. A custom scale of 2 doubles lengths, quadruples surface area and multiplies volume by 8.
      </p>
      <p>
        Z-up to Y-up applies a −90° rotation about X; Y-up to Z-up applies +90°. Custom Euler XYZ rotation
        follows the axis conversion and scale. Centering uses the resulting bounding-box center. Ground
        placement changes only the selected up coordinate. Update the configured preview to inspect these
        changes; tolerance welding and rounding appear in the final exported preview.
      </p>
      <h2>Vertex Optimization and Surface Normals</h2>
      <p>
        A cube can have 36 triangle-corner records but only eight unique positions. Exact merging writes those
        eight positions once and reuses their indices. A tolerance weld additionally moves nearby corners to
        an existing point within the selected radius. This may alter small holes or thin walls. No collapsed
        triangles are silently deleted.
      </p>
      <p>
        Flat normals preserve faceted shading. Area-weighted smooth normals average face vectors at coincident
        positions, which can soften intentional sharp corners; a crease-angle control is not provided. Source
        mode checks whether a facet normal agrees with its triangle before preserving it. Viewport color is
        only an inspection aid and is not added as an OBJ material.
      </p>
      <h2>How to Inspect Your Converted OBJ File</h2>
      <p>
        The export verifier independently reads vertex, face and normal records, checks indices and triangle
        counts, and compares each reopened corner with the configured geometry. Auto precision with preserved
        or exactly merged vertices requires unchanged coordinates. Optional welding and precision permit only
        their documented displacement and report measured area differences and reversed triangles.
      </p>
      <p>
        Download and <a href="/obj-viewer/">preview your converted OBJ file</a> in the dedicated viewer. For
        print preparation, <a href="/stl-viewer/">inspect your STL model before conversion</a>,{' '}
        <a href="/stl-volume-calculator/">calculate your STL model’s volume</a> or{' '}
        <a href="/3d-printing-cost-calculator/">estimate 3D printing costs</a>. Open or inconsistent meshes do
        not receive a reliable-volume claim.
      </p>
      <h2>Troubleshooting STL to OBJ Conversion</h2>
      <ul>
        <li>
          <strong>Invalid or truncated file:</strong> re-export the STL; binary length must match the declared
          triangle count and ASCII facets must be complete.
        </li>
        <li>
          <strong>Wrong dimensions:</strong> confirm source units and custom scale. No unit is guessed.
        </li>
        <li>
          <strong>Unexpected orientation or shading:</strong> preserve orientation first, then check the
          destination importer’s axis settings. Try flat normals before smoothing.
        </li>
        <li>
          <strong>Missing textures:</strong> STL cannot supply texture maps or UVs. Use the original textured
          asset if available.
        </li>
        <li>
          <strong>Open mesh or degenerate faces:</strong> use a mesh repair application if needed. Conversion
          retains these faces and reports checked issues.
        </li>
        <li>
          <strong>Large model or memory error:</strong> retry one file at a time, clear completed files, use
          preserve/exact vertices with flat or no normals, or simplify a copy in a mesh editor. Cancelling
          terminates the active worker.
        </li>
      </ul>
      <h2>Privacy and File Security</h2>
      <p>
        Your selected files and generated results are held locally in memory. The converter does not upload
        model data or store it in a remote database. File processing and ZIP packaging happen in workers;
        previews use local graphics. Ordinary site assets and existing consent-based analytics remain separate
        from model processing. Clear the queue or close the page when finished.
      </p>
      <h2>Continue Your 3D Workflow</h2>
      <p>
        <a href="/obj-to-stl/">Convert OBJ back to STL</a> for a printing workflow,{' '}
        <a href="/glb-to-stl/">convert GLB geometry to STL</a>, or inspect more formats in the{' '}
        <a href="/3d-model-viewer/">3D Model Viewer</a>.{' '}
        <a href="/tools/#file-converters">Explore other 3D file converters</a>.
      </p>
      <h2>Frequently Asked Questions</h2>
      {faqs.map(([question, answer]) => (
        <details key={question}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>
      ))}
    </article>
  );
}
