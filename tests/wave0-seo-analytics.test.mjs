import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {pageMetadata} from '../lib/seo.mjs';
import {tools} from '../lib/catalog.mjs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('pageMetadata emits og:site_name, branded og:title, and twitter image alt on all routes', () => {
  const about = pageMetadata('/about/', {title: 'About', description: 'About ThreeMelo'});
  assert.equal(about.openGraph.siteName, 'ThreeMelo');
  assert.equal(about.openGraph.title, 'About | ThreeMelo');
  assert.equal(about.twitter.card, 'summary_large_image');
  assert.ok(about.twitter.images[0].alt);

  const tool = pageMetadata('/3d-model-viewer/', {
    title: {absolute: 'Free Online 3D Model Viewer'},
    description: 'Inspect models',
    openGraph: {title: 'Free Online 3D Model Viewer'},
    twitter: {card: 'summary_large_image', images: ['/social/3d-model-viewer.png']},
  });
  assert.equal(tool.openGraph.siteName, 'ThreeMelo');
  assert.equal(tool.twitter.images[0].url, '/social/3d-model-viewer.png');
  assert.ok(tool.twitter.images[0].alt.includes('3D Model Viewer'));
});

test('G-code title has no double brand suffix, layout has no mojibake, and 404 page exists', () => {
  const gcodePage = read('app/gcode-viewer/page.jsx');
  assert.match(gcodePage, /title:\s*\{absolute:/);
  const layout = read('app/layout.jsx');
  assert.ok(!layout.includes('ThreeMelo ?'));
  assert.ok(layout.includes('https://threemelo.com/logo.png'));
  assert.ok(existsSync(new URL('../app/not-found.jsx', import.meta.url)));
  const nf = read('app/not-found.jsx');
  assert.match(nf, /index:\s*false/);
});

test('no duplicate Organization on contact, no duplicate BreadcrumbList on model-viewer/nameplate, WebSite has @id', () => {
  const home = read('app/page.jsx');
  assert.match(home, /https:\/\/threemelo\.com\/#website/);
  const contact = read('app/contact/page.jsx');
  assert.doesNotMatch(contact, /'@type':\s*'Organization'/);
  assert.match(read('app/3d-model-viewer/page.jsx'), /includeBreadcrumb=\{false\}/);
  assert.match(read('app/3d-nameplate-generator/page.jsx'), /includeBreadcrumb=\{false\}/);
  assert.match(read('app/stl-to-obj/page.jsx'), /price:'0'/);
  assert.doesNotMatch(read('app/svg-to-stl/page.jsx'), /'@type':'Organization'/);
  assert.ok(read('app/3d-text-generator/page.jsx').includes('/social/3d-text-generator.png'));
});

test('catalog formats match actual capabilities without split JPEG/GCODE casing', () => {
  const bySlug = Object.fromEntries(tools.map(t => [t.slug, t]));
  assert.deepEqual(bySlug['gcode-viewer'].outputFormats, ['PNG', 'JSON', 'CSV']);
  assert.ok(bySlug['mug-mockup-generator'].outputFormats.includes('JPG'));
  assert.ok(!bySlug['mug-mockup-generator'].outputFormats.includes('JPEG'));
  assert.ok(bySlug['3d-printing-cost-calculator'].inputFormats.includes('G-code'));
  assert.ok(!bySlug['3d-printing-cost-calculator'].inputFormats.includes('GCODE'));
  assert.ok(bySlug['box-mockup-generator'].outputFormats.includes('ZIP'));
  assert.ok(bySlug['3d-model-viewer'].inputFormats.includes('KTX2'));
  assert.ok(bySlug['stl-to-obj'].outputFormats.includes('ZIP'));
});

test('encoding defects fixed and duplicate localFont removed from vase and lithophane', () => {
  assert.ok(!read('components/GcodeViewer.jsx').includes('cmÂ³'));
  assert.ok(!read('components/GraphEditor.jsx').includes('{draft.name} ? '));
  assert.ok(!read('components/STLVolume.jsx').includes('</a> ? review'));
  assert.ok(!read('app/3d-vase-generator/page.jsx').includes('next/font/local'));
  assert.ok(!read('app/lithophane-maker/page.jsx').includes('next/font/local'));
});

test('SiteAnalytics excludes studio-nav and does not observe document.body characterData', () => {
  const analytics = read('components/SiteAnalytics.jsx');
  assert.match(analytics, /\.studio-nav/);
  assert.ok(!analytics.includes('characterData: true'));
  assert.ok(!analytics.includes('observe(document.body'));
});
