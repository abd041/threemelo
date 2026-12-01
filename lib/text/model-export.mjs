import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { BufferGeometry, BufferAttribute, Mesh, MeshStandardMaterial } from 'three';
import { transformedMesh } from './geometry.mjs';
export async function modelExport(format, data, c) { if (data.empty)
    throw Error('Enter supported text before exporting.'); if (!['glb', 'obj'].includes(format))
    throw Error('Unsupported model format.'); const transformed = transformedMesh(data, c), geometry = new BufferGeometry(); geometry.setAttribute('position', new BufferAttribute(transformed.positions, 3)); toCreasedNormals(geometry); geometry.setIndex(new BufferAttribute(data.indices, 1)); for (const g of data.groups)
    geometry.addGroup(g.start, g.count, g.materialIndex); const materials = [c.front, c.side].map(color => new MeshStandardMaterial({ color, metalness: c.metalness, roughness: c.roughness, emissive: c.emissive, emissiveIntensity: c.emissiveIntensity })), mesh = new Mesh(geometry, materials); mesh.name = 'ThreeMelo_text'; materials[0].name = 'front'; materials[1].name = 'sides'; try {
    if (format === 'glb') {
        geometry.scale(.001, .001, .001);
        const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
        return new Blob([await new GLTFExporter().parseAsync(mesh, { binary: true, onlyVisible: true })], { type: 'model/gltf-binary' });
    }
    const { OBJExporter } = await import('three/addons/exporters/OBJExporter.js');
    return new Blob([new OBJExporter().parse(mesh)], { type: 'text/plain' });
}
finally {
    geometry.dispose();
    materials.forEach(m => m.dispose());
} }
