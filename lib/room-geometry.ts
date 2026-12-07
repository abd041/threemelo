import ClipperLib from 'clipper-lib';

export interface Point { x: number; z: number }
export interface Footprint { x: number; z: number; width: number; depth: number; rotation?: number }
const EPS = 1e-8;
const SCALE = 1e6;
export function signedArea(points: readonly Point[]): number {
  return points.reduce((sum, a, i) => { const b = points[(i + 1) % points.length]; return sum + a.x * b.z - b.x * a.z; }, 0) / 2;
}
const cross = (a: Point, b: Point, c: Point) => (b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
export function onSegment(p: Point, a: Point, b: Point): boolean {
  return Math.abs(cross(a,b,p)) <= EPS && p.x >= Math.min(a.x,b.x)-EPS && p.x <= Math.max(a.x,b.x)+EPS && p.z >= Math.min(a.z,b.z)-EPS && p.z <= Math.max(a.z,b.z)+EPS;
}
export function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  const ab = cross(a,b,c), ad = cross(a,b,d), ca = cross(c,d,a), cb = cross(c,d,b);
  return (ab*ad < -EPS && ca*cb < -EPS) || onSegment(c,a,b) || onSegment(d,a,b) || onSegment(a,c,d) || onSegment(b,c,d);
}
export function containsPoint(p: Point, points: readonly Point[]): boolean {
  let inside = false;
  for (let i=0,j=points.length-1;i<points.length;j=i++) {
    const a=points[j], b=points[i];
    if(onSegment(p,a,b)) return true;
    if((a.z>p.z)!==(b.z>p.z) && p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x) inside=!inside;
  }
  return inside;
}
export function rotatedFootprint(item: Footprint): Point[] {
  const angle=(item.rotation||0)*Math.PI/180, c=Math.cos(angle), s=Math.sin(angle);
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sz])=>{const x=sx*item.width/2,z=sz*item.depth/2;return {x:item.x+x*c-z*s,z:item.z+x*s+z*c};});
}
function path(points: readonly Point[]): ClipperLib.Path {
  const result=points.map(p=>({X:Math.round(p.x*SCALE),Y:Math.round(p.z*SCALE)}));
  if(!ClipperLib.Clipper.Orientation(result)) result.reverse();
  return result;
}
function booleanPaths(subject: ClipperLib.Paths, clip: ClipperLib.Paths, operation: ClipperLib.ClipType): ClipperLib.Paths {
  if(!subject.length) return [];
  const engine=new ClipperLib.Clipper();
  engine.AddPaths(subject,ClipperLib.PolyType.ptSubject,true);
  if(clip.length) engine.AddPaths(clip,ClipperLib.PolyType.ptClip,true);
  const result: ClipperLib.Paths=[];
  engine.Execute(operation,result,ClipperLib.PolyFillType.pftNonZero,ClipperLib.PolyFillType.pftNonZero);
  return result;
}
const area=(paths:ClipperLib.Paths)=>Math.abs(paths.reduce((sum,p)=>sum+ClipperLib.Clipper.Area(p),0))/(SCALE*SCALE);
/** Union first, then intersect the room. Rotated rectangles, concavities and holes are retained. */
export function occupiedArea(room: readonly Point[], footprints: readonly Point[][]): number {
  const union=booleanPaths(footprints.map(path),[],ClipperLib.ClipType.ctUnion);
  return area(booleanPaths(union,[path(room)],ClipperLib.ClipType.ctIntersection));
}
/** Corner-only checks miss an edge that crosses a concave notch. */
export function containsFootprint(room: readonly Point[], polygon: readonly Point[]): boolean {
  return area(booleanPaths([path(polygon)],[path(room)],ClipperLib.ClipType.ctDifference)) < 1e-7;
}
export function normalizeRotation(degrees: number): number {
  if(!Number.isFinite(degrees)) throw Error('Enter a finite rotation.');
  return ((degrees%360)+360)%360;
}
export interface WallPiece { from: number; to: number; bottom: number; height: number }
export interface OpeningRect { offset: number; width: number; sill: number; height: number }
/** Segment a wall around validated, nonoverlapping architectural openings. */
export function wallPieces(length: number, height: number, openings: readonly OpeningRect[]): WallPiece[] {
  const pieces: WallPiece[]=[]; let cursor=0;
  for(const o of [...openings].sort((a,b)=>a.offset-b.offset)) {
    if(![o.offset,o.width,o.sill,o.height].every(Number.isFinite) || o.offset<cursor || o.offset+o.width>length || o.sill<0 || o.height<=0 || o.width<=0 || o.sill+o.height>height) throw Error('Invalid wall opening.');
    if(o.offset>cursor) pieces.push({from:cursor,to:o.offset,bottom:0,height});
    if(o.sill>0) pieces.push({from:o.offset,to:o.offset+o.width,bottom:0,height:o.sill});
    if(o.sill+o.height<height) pieces.push({from:o.offset,to:o.offset+o.width,bottom:o.sill+o.height,height:height-o.sill-o.height});
    cursor=o.offset+o.width;
  }
  if(cursor<length) pieces.push({from:cursor,to:length,bottom:0,height});
  return pieces;
}
/** Match vertical/horizontal camera spans to the actual canvas aspect. */
export function orthographicBounds(span: number, aspect: number) {
  const vertical=span/Math.min(1,Math.max(aspect,0.001));
  return {left:-vertical*aspect/2,right:vertical*aspect/2,top:vertical/2,bottom:-vertical/2};
}
