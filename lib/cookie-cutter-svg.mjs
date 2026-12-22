import {sanitizeSVG} from './svg/sanitize.ts';

export function sanitizeCookieSVG(text) {
  const info = sanitizeSVG(text);
  if (!info.shapes) throw Error('SVG must contain a filled shape outline (path, rect, circle, ellipse, or polygon).');
  return info.svg;
}
