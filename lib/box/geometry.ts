import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { templates, type Config, type Face } from './config.ts';
export const faceOrder: Face[] = ['right', 'left', 'top', 'bottom', 'front', 'back'];
/** Closed presentation structures. Artwork panels sit inside the bevel, with continuous UVs across lid seams. */
export function packaging(c: Config, panels: Record<Face, T.MeshPhysicalMaterial>, stock: T.MeshPhysicalMaterial) {
    const { width: wm, height: hm, depth: dm } = c.dimensions, w = wm / 100, h = hm / 100, d = dm / 100, type = templates.find(t => t.id === c.template)!.geometry, group = new T.Group(), r = Math.min(w, h, d) * .012, t = Math.min(w, h, d) * .035;
    group.name = 'ThreeMelo packaging — ' + type;
    function block(name: string, bw: number, bh: number, bd: number, x = 0, y = 0, z = 0) { const m = new T.Mesh(new RoundedBoxGeometry(bw, bh, bd, 2, Math.min(r, bw / 5, bh / 5, bd / 5)), stock); m.position.set(x, y, z); m.name = name; m.castShadow = true; m.receiveShadow = true; group.add(m); return m; }
    if (type === 'rigid') {
        block('Rigid base', w, h * .82 - .004, d, 0, -h * .09 - .002);
        block('Separate fitted lid', w, h * .18, d, 0, h * .41);
    }
    else if (type === 'mailer') {
        block('Tray floor', w, t, d, 0, -h / 2 + t / 2);
        block('Mailer lid', w, t, d, 0, h / 2 - t / 2);
        block('Left folded wall', t, h - t * 2, d, -w / 2 + t / 2);
        block('Right folded wall', t, h - t * 2, d, w / 2 - t / 2);
        block('Back hinge panel', w - t * 2, h - t * 2, t, 0, 0, -d / 2 + t / 2);
        block('Front tuck panel', w - t * 2, h - t * 2, t, 0, 0, d / 2 - t / 2);
    }
    else if (type === 'sleeve' || type === 'drawer') {
        block('Sleeve top', w, t, d, 0, h / 2 - t / 2);
        block('Sleeve bottom', w, t, d, 0, -h / 2 + t / 2);
        block('Sleeve left', t, h - t * 2, d, -w / 2 + t / 2);
        block('Sleeve right', t, h - t * 2, d, w / 2 - t / 2);
        if (type === 'sleeve')
            block('Inner pack', w - t * 2.5, h - t * 2.5, d);
        else {
            const iw = w - t * 2.5, ih = h - t * 2.5;
            block('Inner drawer', iw, t, d, 0, -h / 2 + t * 1.75);
            block('Drawer left wall', t, ih, d, -iw / 2 + t / 2);
            block('Drawer right wall', t, ih, d, iw / 2 - t / 2);
            block('Drawer back wall', iw, ih, t, 0, 0, -d / 2 + t / 2);
            const front = new T.Mesh(new T.ExtrudeGeometry(notchedFace(iw, ih), { depth: t, bevelEnabled: false, curveSegments: 16 }), stock);
            front.name = 'Notched drawer front';
            front.position.z = d / 2 - t;
            front.castShadow = true;
            group.add(front);
        }
    }
    else
        block('Beveled carton', w, h, d);
    function notchedFace(pw: number, ph: number) { const shape = new T.Shape(), notch = Math.min(w, h) * .13; shape.moveTo(-pw / 2, -ph / 2); shape.lineTo(pw / 2, -ph / 2); shape.lineTo(pw / 2, ph / 2); shape.lineTo(notch, ph / 2); shape.absarc(0, ph / 2, notch, 0, Math.PI, true); shape.lineTo(-pw / 2, ph / 2); shape.closePath(); return shape; }
    function panel(face: Face, y0 = 0, y1 = 1) {
        const side = face === 'left' || face === 'right', horizontal = face === 'top' || face === 'bottom', pw = (side ? d : w) - 2 * r, ph = (horizontal ? d : h) - 2 * r, notched = type === 'drawer' && face === 'front', g = notched ? new T.ShapeGeometry(notchedFace(pw, ph)) : new T.PlaneGeometry(pw, ph * (y1 - y0)), uv = g.getAttribute('uv');
        for (let i = 0; i < uv.count; i++) {
            if (notched) {
                uv.setXY(i, uv.getX(i) / pw + .5, uv.getY(i) / ph + .5);
            }
            else
                uv.setY(i, y0 + uv.getY(i) * (y1 - y0));
        }
        const m = new T.Mesh(g, panels[face]);
        m.name = face + ' artwork';
        const y = (y0 + y1 - 1) * ph / 2;
        if (face === 'front')
            m.position.set(0, y, d / 2 + .0005);
        if (face === 'back') {
            m.position.set(0, y, -d / 2 - .0005);
            m.rotation.y = Math.PI;
        }
        if (face === 'right') {
            m.position.set(w / 2 + .0005, y, 0);
            m.rotation.y = Math.PI / 2;
        }
        if (face === 'left') {
            m.position.set(-w / 2 - .0005, y, 0);
            m.rotation.y = -Math.PI / 2;
        }
        if (face === 'top') {
            m.position.set(0, h / 2 + .0005, 0);
            m.rotation.x = -Math.PI / 2;
        }
        if (face === 'bottom') {
            m.position.set(0, -h / 2 - .0005, 0);
            m.rotation.x = Math.PI / 2;
        }
        m.castShadow = false;
        m.receiveShadow = true;
        group.add(m);
    }
    for (const face of faceOrder) {
        if (type === 'rigid' && !['top', 'bottom'].includes(face)) {
            panel(face, 0, .817);
            panel(face, .824, 1);
        }
        else
            panel(face);
    }
    // Physical shallow fold strips and a tuck tab add panel boundaries without pretending to be production dielines.
    if (type === 'mailer') {
        block('Front tuck tab', w * .35, h * .12, t * .25, 0, h * .38, d / 2 + .002);
        block('Left folded rim', t * .28, h * .03, d * .95, -w / 2 - .001, h * .45);
        block('Right folded rim', t * .28, h * .03, d * .95, w / 2 + .001, h * .45);
    }
    if (c.template === 'shipping') {
        block('Carton top seam', w * .012, .002, d * .98, 0, h / 2 + .002);
    }
    return group;
}
export function disposeGeometry(group: T.Group) { group.traverse(o => { if (o instanceof T.Mesh)
    o.geometry.dispose(); }); }
