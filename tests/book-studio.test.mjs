import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3,Mesh,MeshBasicMaterial} from 'three';
import {defaults,validateConfig,configure,selectPreset,presets,serialize,parseProject,commit,undo,redo,exportSize,estimateSpine,recommendTrim,trims} from '../lib/book/config.ts';
import {buildScene,disposeGroup} from '../lib/book/geometry.ts';
import {imageDimensions,validateDimensions} from '../lib/shirt/image-header.ts';
test('book settings round trip and reject malformed, unsafe or impossible projects',()=>{
  assert.deepEqual(parseProject(serialize(defaults)),defaults);
  for(const patch of [{width:NaN},{height:100},{depth:0},{spineWidth:.1},{coverThickness:2},{cover:'url(https://example.com)'},{preset:'unknown'},{wrapFront:20,wrapBack:30},{frontFit:{mode:'cover',x:50,y:NaN,scale:1,rotation:0}},{title:'x'.repeat(101)},{background:'remote'}, {extra:1}])assert.throws(()=>validateConfig({...defaults,...patch}));
  for(const text of ['null','[]','{','{"version":99}','x'.repeat(40001)])assert.throws(()=>parseProject(text));
  assert.throws(()=>validateConfig({...defaults,frontFit:null}));
});
test('book dimension edits keep covers outside the page block',()=>{
  const deep=configure(defaults,{depth:2.8});assert.ok(deep.spineWidth>=deep.depth+2*deep.coverThickness);
  const thin=configure(defaults,{spineWidth:.08});assert.ok(thin.depth>=.05);assert.ok(thin.spineWidth>=thin.depth+2*thin.coverThickness);
  for(const [,w,h]of trims)assert.equal(configure(defaults,{width:w,height:h}).height,h);
  assert.equal(estimateSpine(240,.1),12);for(const args of [[0,.1],[2001,.1],[21.5,.1],[100,1]])assert.throws(()=>estimateSpine(...args));
  assert.equal(recommendTrim(600,900)[0],'6 × 9');
});
test('all 14 scenes have finite nonempty geometry, correct orientations and bounded complexity',()=>{
  const sizes={};for(const [id]of presets){const model=buildScene(selectPreset(defaults,id)),bounds=new Box3().setFromObject(model),size=bounds.getSize(new Vector3());let triangles=0;
    assert.ok(size.toArray().every(v=>Number.isFinite(v)&&v>0));assert.ok(bounds.getCenter(new Vector3()).length()<.0001);model.traverse(o=>{if(o instanceof Mesh){triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v));if(o.material instanceof MeshBasicMaterial&&o.geometry.type==='PlaneGeometry')assert.ok(Math.abs(o.geometry.parameters.width/o.geometry.parameters.height-defaults.width/defaults.height)<.0001,'Device cover must preserve the trim ratio');}});assert.ok(triangles<60000,id);sizes[id]=size;disposeGroup(model);assert.equal(model.children.length,0);
  }
  assert.ok(sizes.pair.x>sizes.hardcover.x*1.8);assert.ok(sizes.multiple.x>sizes.hardcover.x*2.4);assert.ok(sizes.flat.y<sizes.flat.z/2);assert.ok(sizes.phone.x<sizes.tablet.x);
});
test('history branches safely, caps at 40 changes and does not duplicate identical states',()=>{
  let h={past:[],present:defaults,future:[]};assert.equal(commit(h,defaults),h);h=commit(h,{...defaults,title:'Second'});assert.equal(undo(h).present.title,defaults.title);assert.equal(redo(undo(h)).present.title,'Second');assert.equal(commit(undo(h),{...defaults,title:'Branch'}).future.length,0);
  for(let i=0;i<60;i++)h=commit(h,{...defaults,title:String(i)});assert.equal(h.past.length,40);
});
test('export dimensions reject fractions, overflow, extreme aspect and low-memory limits',()=>{
  assert.deepEqual(exportSize(4096,4096),{width:4096,height:4096});for(const pair of [[0,100],[NaN,100],[12.5,100],[4097,4096],[64,4096]])assert.throws(()=>exportSize(...pair));assert.throws(()=>exportSize(4096,4096,2048));
});
test('image headers enforce dimensions before decoding',()=>{
  const bytes=new Uint8Array(24),v=new DataView(bytes.buffer);v.setUint32(0,0x89504e47);bytes.set([73,72,68,82],12);v.setUint32(16,100000);v.setUint32(20,100000);assert.throws(()=>validateDimensions(imageDimensions(bytes)));assert.equal(imageDimensions(new Uint8Array([1,2,3])),null);
});
