import { loadFont } from '../../lib/text/fonts.mjs';
import { buildText, inspectTextMesh, transformedMesh } from '../../lib/text/geometry.mjs';
import { inspectFont, validateTypeface } from '../../lib/text/project.ts';
import { exportSTL } from '../../lib/lithophane/exports.ts';
self.onmessage = async ({ data }) => { try {
    if (data.kind === 'font') {
        inspectFont(new Uint8Array(data.buffer));
        const { TTFLoader } = await import('three/addons/loaders/TTFLoader.js');
        const font = validateTypeface(new TTFLoader().parse(data.buffer));
        self.postMessage({ font });
        return;
    }
    self.postMessage({ phase: 'Loading font' });
    const font = await loadFont(data.config.font, data.customFont);
    self.postMessage({ phase: 'Building typography' });
    const mesh = buildText(data.config, font);
    self.postMessage({ phase: 'Checking mesh' });
    const metrics = inspectTextMesh(mesh, data.config);
    if (data.kind === 'stl') {
        if (mesh.empty)
            throw Error('Enter supported text before exporting.');
        if (!metrics.valid)
            throw Error('STL validation failed. ' + metrics.errors.join(' ') + ' Try disabling bevel or choosing another font.');
        const file = exportSTL(transformedMesh(mesh, data.config), true, metrics);
        self.postMessage({ file, metrics }, [file]);
    }
    else
        self.postMessage({ mesh, metrics }, [mesh.positions.buffer, mesh.normals.buffer, mesh.indices.buffer]);
}
catch (error) {
    self.postMessage({ error: error.message || 'Typography processing failed. Try a simpler design.' });
} };
