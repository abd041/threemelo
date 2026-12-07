import test from 'node:test';
import assert from 'node:assert/strict';
import {validStateFragment} from '../scripts/validate-state-fragment.mjs';
import {defaults,serialize} from '../lib/mug/config.ts';
import {defaults as vaseDefaults,shareFragment} from '../lib/vase/config.ts';

test('SEO state-fragment validation uses the mug editor parser',()=>{
  const fragment=new URLSearchParams({mug:serialize(defaults)}).toString();
  assert.equal(validStateFragment('/mug-mockup-generator/',fragment),true);
  assert.equal(validStateFragment('/3d-vase-generator/',fragment),false);
});
test('SEO state-fragment validation retains valid vase configurations',()=>{
  assert.equal(validStateFragment('/3d-vase-generator/',shareFragment(vaseDefaults).slice(1)),true);
});
test('malformed or unsupported state remains a failed link',()=>{
  for(const value of ['mug=bad','mug=%7B%22version%22%3A99%7D','mug=','mug='+ 'x'.repeat(25000)])assert.equal(validStateFragment('/mug-mockup-generator/',value),false);
  assert.equal(validStateFragment('/3d-vase-generator/','vase=bad'),false);
});
test('ordinary anchors and unrelated routes are never exempted',()=>{
  assert.equal(validStateFragment('/mug-mockup-generator/','missing-anchor'),false);
  assert.equal(validStateFragment('/tools/',new URLSearchParams({mug:serialize(defaults)}).toString()),false);
});
