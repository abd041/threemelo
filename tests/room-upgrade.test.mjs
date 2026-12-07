import test from 'node:test';
import assert from 'node:assert/strict';
import {containsFootprint, occupiedArea, normalizeRotation, orthographicBounds, segmentsIntersect, wallPieces} from '../lib/room-geometry.ts';
import {TEMPLATES, addFurniture, addOpening, blankProject, createHistory, footprint, formatLength, lPoints, metrics, parseLength, placementIssues, rectPoints, templateProject, validatePolygon, validateProject} from '../lib/room-planner.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const room=()=>validateProject({...blankProject(),width:5,depth:4,height:2.8,units:'m'});

test('room: reference rectangle, L-shape, volume and physical units',()=>{
  const m=metrics(room());near(m.area,20);near(m.perimeter,18);near(m.volume,56);
  near(metrics({...room(),shape:'l',cutW:2,cutD:2}).area,16);
  for(const [text,expected] of [['1 ft',0.3048],['1 in',0.0254],['10 ft',3.048],['100 cm',1],['1000 mm',1],['8 feet 6 inches',2.5908],['2500 mm',2.5]])near(parseLength(text),expected);
  assert.equal(formatLength(1,'mm'),'1000 mm');assert.equal(formatLength(0.0254,'in'),'1.00 in');
  for(const unit of ['m','cm','mm','in','ft','ft-in'])near(validateProject({...room(),units:unit}).width,5);
});
test('room: union area excludes overlap and clips rotated footprints to room',()=>{
  const a={x:0,z:0,width:2,depth:1,rotation:0},b={...a,x:1.5};
  near(occupiedArea(rectPoints(10,10),[footprint(a),footprint(b)]),3.5);
  near(occupiedArea(rectPoints(2,2),[footprint({...a,x:1})]),1);
  near(occupiedArea(rectPoints(10,10),[footprint({...a,rotation:37})]),2);
  near(occupiedArea(rectPoints(2,2),[rectPoints(8,8)]),4);
});
test('room: touching walls are contained; spanning a concave notch is not',()=>{
  assert.equal(containsFootprint(rectPoints(4,4),rectPoints(4,4)),true);
  const u=[{x:0,z:0},{x:4,z:0},{x:4,z:4},{x:3,z:4},{x:3,z:1},{x:1,z:1},{x:1,z:4},{x:0,z:4}];
  const crossing=[{x:0.5,z:2},{x:3.5,z:2},{x:3.5,z:3},{x:0.5,z:3}];
  assert.equal(containsFootprint(u,crossing),false);
  assert.equal(containsFootprint(lPoints(5,4,2,2),rectPoints(10,10)),false);
});
test('room: collinear, touching and repeated polygon vertices rejected',()=>{
  assert.equal(segmentsIntersect({x:0,z:0},{x:3,z:0},{x:1,z:0},{x:4,z:0}),true);
  assert.throws(()=>validatePolygon([{x:0,z:0},{x:4,z:0},{x:4,z:4},{x:2,z:0},{x:0,z:4}]));
  assert.throws(()=>validatePolygon([{x:0,z:0},{x:4,z:0},{x:4,z:4},{x:0,z:0},{x:0,z:4}]));
});
test('room: openings conserve wall area and expose actual voids',()=>{
  const pieces=wallPieces(5,2.8,[{offset:1,width:1,height:2,sill:0},{offset:3,width:1,height:1,sill:1}]);
  near(pieces.reduce((a,p)=>a+(p.to-p.from)*p.height,0),11);
  assert.equal(pieces.some(p=>p.from<1.5&&p.to>1.5&&p.bottom<1),false);
  assert.throws(()=>wallPieces(4,2.8,[{offset:3,width:2,height:2,sill:0}]));
});
test('room: supported surface, rug, ceiling and inward door clearance',()=>{
  let p=addFurniture(room(),'coffee-table');p=addFurniture(p,'table-lamp');p=validateProject(p);
  p.items[1].elevation=p.items[0].height;assert.deepEqual(placementIssues(p,p.items[1]),[]);
  p.items[1].elevation=0.1;assert.ok(placementIssues(p,p.items[1]).some(v=>v.includes('overlaps')));
  p.items[1].elevation=2.7;assert.ok(placementIssues(p,p.items[1]).includes('exceeds the ceiling height'));
  p=validateProject(addFurniture(addOpening(room(),'door-single'),'sofa-2',{x:0,z:-1.5}));
  assert.ok(placementIssues(p,p.items[0]).some(v=>v.includes('door swing')));
  p.items[0].z=1;assert.equal(placementIssues(p,p.items[0]).some(v=>v.includes('door swing')),false);
  p=validateProject(addFurniture(addFurniture(room(),'rug-rect'),'sofa-2'));assert.deepEqual(placementIssues(p,p.items[1]),[]);
});
test('room: invalid imports rejected, valid rotations normalized, no injected fields',()=>{
  const p=validateProject(addFurniture(room(),'sofa-2'));
  for(const value of [NaN,Infinity,null,'2'])assert.throws(()=>validateProject({...p,items:[{...p.items[0],x:value}]}));
  assert.throws(()=>validateProject({...p,version:99}));
  assert.throws(()=>validateProject({...p,items:[{...p.items[0],type:'__proto__'}]}));
  assert.throws(()=>validateProject({...addOpening(room(),'door-single'),openings:[{...addOpening(room(),'door-single').openings[0],width:0}]}));
  const clean=validateProject(JSON.parse(JSON.stringify({...p,injected:'bad'})));assert.equal(clean.injected,undefined);
  near(normalizeRotation(-450),270);near(validateProject({...p,items:[{...p.items[0],rotation:765}]}).items[0].rotation,45);
});
test('room: saved identity survives undo; template instances have fresh IDs; roundtrip exact',()=>{
  const p=room(),history=createHistory(p);history.commit(addFurniture(p,'sofa-2'));history.setIdentity('saved');assert.equal(history.undo().id,'saved');assert.equal(history.redo().id,'saved');
  const a=templateProject('modern-living'),b=templateProject('modern-living');assert.ok(a.items.every(i=>!b.items.some(j=>i.id===j.id)));
  assert.deepEqual(validateProject(JSON.parse(JSON.stringify(a))),a);
});
test('room: portrait and landscape orthographic frusta preserve scale',()=>{
  for(const aspect of [0.5,1,2,3]) {const b=orthographicBounds(10,aspect);near((b.right-b.left)/(b.top-b.bottom),aspect);assert.ok(b.top-b.bottom>=10);}
});
test('room: every existing template has no placement warnings',()=>{
  for(const t of TEMPLATES){const p=templateProject(t.id);for(const item of p.items)assert.deepEqual(placementIssues(p,item),[],`${t.id}: ${item.type}`);}
});
test('room: adding a window finds a free wall interval after a door',()=>{
  const p=validateProject(addOpening(addOpening(room(),'door-single'),'window-standard'));
  assert.equal(p.openings.length,2);assert.notEqual(p.openings[0].offset,p.openings[1].offset);
});
