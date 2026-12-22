import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {csvCell, csvRow} from '../lib/csv.mjs';
import {inventoryCsv} from '../lib/room-planner.mjs';
import {csvCell as printCostCsvCell} from '../lib/print-cost/exports.ts';
import {reportCsv} from '../lib/gcode/statistics.mjs';
import {sanitizeCookieSVG} from '../lib/cookie-cutter-svg.mjs';
import {validateSVG, sampleSVG} from '../lib/svg-stl.mjs';

test('CSV helper neutralizes formula triggers and quotes properly without corrupting numbers', () => {
  assert.equal(csvCell(-1.3), '-1.3');
  assert.equal(csvCell(0), '0');
  assert.equal(csvCell(42.75), '42.75');
  assert.equal(csvCell(Number.NaN), '""');
  assert.equal(csvCell('=CMD|\' /C calc\'!A0'), '"\'=CMD|\' /C calc\'!A0"');
  assert.equal(csvCell('+2+3'), '"\'+2+3"');
  assert.equal(csvCell('-2+3'), '"\'-2+3"');
  assert.equal(csvCell('@SUM(A1:A2)'), '"\'@SUM(A1:A2)"');
  assert.equal(csvCell('  =1+1'), '"\'  =1+1"');
  assert.equal(csvCell('\uFEFF=1+1'), '"\'\uFEFF=1+1"');
  assert.equal(csvCell('\t=1+1'), '"\'\t=1+1"');
  assert.equal(csvCell('\r=1+1'), '"\'\r=1+1"');
  assert.equal(csvCell('\n=1+1'), '"\'\n=1+1"');
  assert.equal(csvCell('Quote "Desk", 1'), '"Quote ""Desk"", 1"');
  assert.equal(csvRow(['sofa', '=1+1', -1.25]), '"sofa","\'=1+1",-1.25');
  // Print-cost helper preserves legitimate negative numbers while neutralizing formula strings.
  assert.equal(printCostCsvCell(-12.5), '"-12.5"');
  assert.equal(printCostCsvCell('-12.5'), '"\'-12.5"');
  assert.equal(printCostCsvCell('=1+1'), '"\'=1+1"');
});

test('Room Planner inventoryCsv neutralizes injection, escapes quotes, and preserves negative coords', () => {
  const csv = inventoryCsv({
    items: [
      {type: 'sofa', name: '=CMD|\' /C calc\'!A0', width: 2, depth: 1, height: 0.8, x: -1.3, z: -0.5, rotation: 0},
      {type: 'chair', name: '+2+3', width: 0.6, depth: 0.6, height: 0.9, x: 1, z: 1, rotation: 90},
      {type: 'desk', name: 'Quote "Desk", Main', width: 1.4, depth: 0.7, height: 0.75, x: 2, z: -2.25, rotation: 180},
    ],
  });
  const lines = csv.split('\n');
  assert.equal(lines[0], 'type,name,width_m,depth_m,height_m,x_m,z_m,rotation_deg');
  assert.equal(lines[1], '"sofa","\'=CMD|\' /C calc\'!A0",2,1,0.8,-1.3,-0.5,0');
  assert.equal(lines[2], '"chair","\'+2+3",0.6,0.6,0.9,1,1,90');
  assert.equal(lines[3], '"desk","Quote ""Desk"", Main",1.4,0.7,0.75,2,-2.25,180');
});

test('G-code reportCsv neutralizes formula strings while preserving numeric values', () => {
  const csv = reportCsv({schemaVersion: 1, note: '=HYPERLINK("https://evil.test")', minZ: -0.2});
  assert.match(csv, /"note","'=HYPERLINK\(""https:\/\/evil\.test""\)"/);
  assert.match(csv, /"minZ","-0\.2"/);
});

test('Cookie Cutter strict SVG sanitizer preserves valid geometry and rejects hostile payloads', () => {
  const valid = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10 L90 10 L90 90 L10 90 Z" fill="#000"/></svg>';
  const cleaned = sanitizeCookieSVG(valid);
  assert.match(cleaned, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(cleaned, /<path /);
  assert.equal(validateSVG(sampleSVG), sampleSVG);

  const hostile = [
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:x="http://www.w3.org/2000/svg"><x:script>alert(1)</x:script><path d="M0 0L10 0L10 10Z"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><object data="evil"/><path d="M0 0L10 0L10 10Z"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><embed/><path d="M0 0L10 0L10 10Z"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><set attributeName="href" to="x"/><path d="M0 0L10 0L10 10Z"/></svg>',
    '<!DOCTYPE svg [<!ENTITY xxe "boom">]><svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0L10 0L10 10Z"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div>hi</div></foreignObject><path d="M0 0L10 0L10 10Z"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><path onclick="alert(1)" d="M0 0L10 0L10 10Z"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><path fill="url(https://evil.test/#a)" d="M0 0L10 0L10 10Z"/></svg>',
    '<svg xmlns="http://www.w3.org/1999/xhtml"><path d="M0 0L10 0L10 10Z"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg">' + '<path d="M0 0L1 0L1 1Z"/>'.repeat(501) + '</svg>',
    '<svg xmlns="http://www.w3.org/2000/svg">' + '<g>'.repeat(35) + '<path d="M0 0L1 0L1 1Z"/>' + '</g>'.repeat(35) + '</svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 L10 10"',
    '<svg xmlns="http://www.w3.org/2000/svg"><text>no shapes</text></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0L10 0L10 10Z"/></svg>' + ' '.repeat(510 * 1024),
  ];
  for (const payload of hostile) {
    assert.throws(() => sanitizeCookieSVG(payload), `Expected sanitizeCookieSVG to reject: ${payload.slice(0, 80)}`);
    assert.throws(() => validateSVG(payload), `Expected validateSVG to reject: ${payload.slice(0, 80)}`);
  }
});

test('vercel.json defines static-host security headers with Report-Only CSP and no conflicting redirects', () => {
  const cfg = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.equal(cfg.redirects, undefined);
  assert.ok(Array.isArray(cfg.headers) && cfg.headers.length >= 1);
  const globalRule = cfg.headers.find(h => h.source === '/(.*)');
  assert.ok(globalRule);
  const map = Object.fromEntries(globalRule.headers.map(h => [h.key.toLowerCase(), h.value]));
  assert.equal(map['x-content-type-options'], 'nosniff');
  assert.equal(map['x-frame-options'], 'DENY');
  assert.equal(map['referrer-policy'], 'strict-origin-when-cross-origin');
  assert.ok(map['permissions-policy']);
  assert.ok(map['content-security-policy-report-only']);
  assert.equal(map['content-security-policy'], undefined, 'CSP must start in Report-Only mode');
  assert.match(map['content-security-policy-report-only'], /wasm-unsafe-eval/);
  assert.match(map['content-security-policy-report-only'], /worker-src[^;]*blob:/);
  assert.match(map['content-security-policy-report-only'], /https:\/\/www\.googletagmanager\.com/);
});

test('package-lock.json stays synchronized with package.json runtime font dependencies', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
  const fonts = ['@fontsource-variable/inter', '@fontsource-variable/jetbrains-mono', '@fontsource-variable/space-grotesk'];
  for (const name of fonts) {
    assert.ok(pkg.dependencies[name], `${name} missing from package.json dependencies`);
    assert.equal(pkg.devDependencies[name], undefined, `${name} should not remain in package.json devDependencies`);
    assert.equal(lock.packages[''].dependencies[name], pkg.dependencies[name], `${name} missing from lockfile root dependencies`);
    assert.equal(lock.packages[''].devDependencies[name], undefined, `${name} should not remain in lockfile root devDependencies`);
    assert.equal(lock.packages[`node_modules/${name}`].dev, undefined, `${name} must not be marked dev:true in lockfile`);
  }
});
