import {analyze, faceNormals} from '../stl/geometry.ts';
import {MAX_BYTES, MAX_TRIANGLES, MAX_VERTICES, MAX_OUTPUT_BYTES, DIAGNOSTICS_LIMIT, PREVIEW_LIMIT} from './settings.ts';
import {triangulate, cross} from './triangulate.ts';
import type {V3} from './triangulate.ts';
import type {Format} from './settings.ts';
import type {Metrics} from '../stl/types.ts';

export type ParsedOBJ = {positions: Float64Array; vertices: number; faces: number; warnings: string[]};
export type Health = {boundaryEdges: number; nonManifoldEdges: number; inconsistentEdges: number; components: number; duplicateTriangles: number};
export type Prepared = {positions: Float32Array; normals: Float32Array | null; metrics: Metrics; health: Health | null; warnings: string[]};
export type Progress = (message: string, percent?: number) => void;
const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const number = (s: string) => {if (!numeric.test(s) || !Number.isFinite(Number(s))) throw Error('Invalid or non-finite numeric coordinate.'); return Number(s);};

export function parseOBJ(text: string, progress: Progress = ()=>{}): ParsedOBJ {
  if(!text.trim())throw Error('This file is empty. Choose an OBJ polygon mesh.');
  if(text.length>MAX_BYTES)throw Error('Maximum OBJ file size is 50 MB (50 MiB).');
  if(/[\u0000-\u0008\u000e-\u001f]/.test(text))throw Error('Expected a text Wavefront OBJ file, not binary data.');
  const vertices: V3[]=[], output: number[]=[], warnings=new Set<string>();
  let faces=0, work=0, lineNumber=0;
  const warn=(s: string)=>{warnings.add(s);};
  const memoryGuard=()=>{if(text.length*4+vertices.length*128+output.length*24>384*1024*1024)throw Error('Estimated working memory exceeds the 384 MiB budget. Use a smaller or externally simplified model.');};
  // Iterate lines without allocating an array containing the entire file.
  for(const match of text.matchAll(/[^\r\n]+/g)) {
    lineNumber++;
    if(match[0].length>131072)throw Error('A line exceeds the safe parsing limit (128 KiB).');
    const line=match[0].replace(/#.*/, '').trim();if(!line)continue;
    const [kind,...args]=line.split(/\s+/);
    try {
      if(kind==='v') {
        if(args.length!==3&&args.length!==4&&args.length!==6&&args.length!==7)throw Error('A vertex needs three coordinates, optional weight or RGB colors.');
        const values=args.map(number);
        if((args.length===4||args.length===7)&&values[3]!==1)throw Error('Homogeneous vertex weights other than 1 are unsupported. Export ordinary polygon vertices.');
        if(args.length>=6)warn('Vertex colors are not stored in STL.');
        vertices.push(values.slice(0,3) as V3);
        if(vertices.length>MAX_VERTICES)throw Error('Vertex complexity limit exceeded (1,000,000).');
        memoryGuard();
      } else if(kind==='f') {
        if(args.length<3||args.length>1024)throw Error('Each face must have 3 to 1,024 references.');
        work+=args.length*args.length;
        if(work>25_000_000)throw Error('Polygon complexity limit exceeded. Triangulate the model before conversion.');
        const ids=args.map(ref=>{
          if(!/^[+-]?\d+(?:\/[+-]?\d+|\/\/[+-]?\d+|\/[+-]?\d+\/[+-]?\d+)?$/.test(ref))throw Error('Invalid face reference syntax.');
          const parts=ref.split('/');
          if(parts.some(s=>s!==''&&(!Number.isSafeInteger(Number(s))||Number(s)===0)))throw Error('Face references must use nonzero integer indices.');
          const n=Number(parts[0]),id=n<0?vertices.length+n:n-1;
          if(id<0||id>=vertices.length)throw Error('Vertex reference out of range. Define vertices before their faces.');
          if(parts.length>1)warn('Texture and normal references are ignored; normals are recalculated from the exported triangles.');
          return id;
        });
        const points=ids.map(i=>vertices[i]);
        for(const tri of triangulate(points,warn)){
          for(const id of tri)output.push(...points[id]);
          if(output.length/9>MAX_TRIANGLES)throw Error('Triangle complexity limit exceeded (1,000,000).');
          memoryGuard();
        }
        faces++;
      } else if(['vt','vn'].includes(kind)) {
        if((kind==='vn'&&args.length!==3)||(kind==='vt'&&(args.length<1||args.length>3))||args.some(s=>!numeric.test(s)||!Number.isFinite(Number(s))))throw Error('Invalid texture or normal coordinates.');
      } else if(['mtllib','usemtl'].includes(kind)) warn('Materials and textures are omitted. Referenced files and URLs are never fetched.');
      else if(['o','g','s'].includes(kind)) { /* Groups share one STL surface. */ }
      else if(['l','p','curv','curv2','surf','cstype','deg','bmat','step','parm','trim','hole','scrv','sp','end','con','vp'].includes(kind))throw Error('Unsupported lines, points or free-form geometry. Export a polygon mesh first.');
      else throw Error('Unsupported OBJ statement. Export a standard polygon OBJ without extensions or line continuations.');
    } catch(e) {throw Error(`OBJ record ${lineNumber}: ${e instanceof Error?e.message:'Invalid geometry.'}`);}
    if(lineNumber%10000===0)progress('Parsing and triangulating OBJ',Math.round((match.index||0)/text.length*100));
  }
  if(!vertices.length)throw Error('No vertices found. Choose a Wavefront OBJ polygon mesh.');
  if(!faces)throw Error('No polygon faces found. Export a mesh with face records.');
  return {positions:new Float64Array(output),vertices:vertices.length,faces,warnings:[...warnings]};
}

// Exact equality at the supplied coordinate precision; no tolerance welding or repairs.
// The shared STL viewer uses quantized matching, unsuitable for this stricter check.
export function diagnose(p: Float32Array | Float64Array): Health | null {
  const count=p.length/9;if(count>DIAGNOSTICS_LIMIT)return null;
  const vertices=new Map<string,number>(),edges=new Map<string,{count:number; direction:number; face:number}>(),triangles=new Set<string>(),parent=Int32Array.from({length:count},(_,i)=>i);
  const root=(i:number):number=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  let duplicateTriangles=0;
  for(let i=0;i<count;i++){
    const ids:number[]=[];
    for(let j=0;j<3;j++){const at=i*9+j*3,key=`${p[at]},${p[at+1]},${p[at+2]}`;let id=vertices.get(key);if(id===undefined){id=vertices.size;vertices.set(key,id);}ids.push(id);}
    const key=[...ids].sort((a,b)=>a-b).join(',');if(triangles.has(key))duplicateTriangles++;triangles.add(key);
    for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],key=a<b?`${a}:${b}`:`${b}:${a}`,edge=edges.get(key);if(edge){edge.count++;edge.direction+=a<b?1:-1;parent[root(i)]=root(edge.face);}else edges.set(key,{count:1,direction:a<b?1:-1,face:i});}
  }
  let boundaryEdges=0,nonManifoldEdges=0,inconsistentEdges=0;
  for(const e of edges.values()){if(e.count===1)boundaryEdges++;if(e.count>2)nonManifoldEdges++;if(e.count===2&&e.direction!==0)inconsistentEdges++;}
  return {boundaryEdges,nonManifoldEdges,inconsistentEdges,components:new Set(parent.map((_,i)=>root(i))).size,duplicateTriangles};
}

export function prepareOBJ(parsed: ParsedOBJ, scale=1, progress: Progress=()=>{}): Prepared {
  if(!Number.isFinite(scale)||scale<=0)throw Error('Scale must be positive and finite.');
  progress('Applying scale and validating float32 precision');
  const p=new Float32Array(parsed.positions.length);
  for(let i=0;i<p.length;i++){p[i]=parsed.positions[i]*scale;if(!Number.isFinite(p[i]))throw Error('Scaled coordinates overflow STL float32 precision. Reduce the scale.');}
  for(let i=0;i<p.length;i+=9){
    const n=cross([p[i],p[i+1],p[i+2]],[p[i+3],p[i+4],p[i+5]],[p[i+6],p[i+7],p[i+8]]);
    if(!Math.hypot(...n))throw Error('A triangle collapses at STL float32 precision. Recenter or rescale the source model before conversion.');
    const original=(offset:number)=>[parsed.positions[offset]*scale,parsed.positions[offset+1]*scale,parsed.positions[offset+2]*scale] as V3;
    const before=cross(original(i),original(i+3),original(i+6));
    if(n.reduce((sum,x,j)=>sum+x*before[j],0)<=0)throw Error('Float32 rounding changes a triangle orientation. Recenter the source model before conversion.');
  }
  progress('Analyzing exported geometry');
  const metrics=analyze(p,undefined,false),health=diagnose(p),warnings=[...parsed.warnings];
  if(!health)warnings.push('Extended diagnostics skipped above 100,000 triangles.');
  if(metrics.degenerate)warnings.push('Very thin triangles were detected relative to the whole model; inspect these in your modeling application.');
  return {positions:p,normals:p.length/9<=PREVIEW_LIMIT?faceNormals(p):null,metrics,health,warnings};
}

export function writeSTL(p: Float32Array, format: Format='binary', progress: Progress=()=>{}): ArrayBuffer | string {
  if(format!=='binary'&&format!=='ascii')throw Error('Invalid STL output format.');
  const count=p.length/9;
  if(!count||!Number.isInteger(count)||count>MAX_TRIANGLES)throw Error('Invalid triangle buffer.');
  if((format==='binary'?84+50*count:1024*count)>MAX_OUTPUT_BYTES)throw Error('Estimated output exceeds the 128 MiB memory budget. Choose binary STL or a smaller model.');
  const buffer=format==='binary'?new ArrayBuffer(84+50*count):null,view=buffer?new DataView(buffer):null,chunks:string[]=[];
  if(view){new Uint8Array(buffer!).set(new TextEncoder().encode('ThreeMelo geometry-only binary STL'));view.setUint32(80,count,true);}
  else chunks.push('solid ThreeMelo\n');
  for(let i=0;i<count;i++){
    const at=i*9,a:V3=[p[at],p[at+1],p[at+2]],b:V3=[p[at+3],p[at+4],p[at+5]],c:V3=[p[at+6],p[at+7],p[at+8]],n=cross(a,b,c),len=Math.hypot(...n);
    if(![...a,...b,...c,...n].every(Number.isFinite)||!len)throw Error('Invalid or degenerate output triangle.');
    const normal=n.map(x=>x/len);
    if(view){[...normal,...a,...b,...c].forEach((x,j)=>view.setFloat32(84+50*i+4*j,x,true));view.setUint16(84+50*i+48,0,true);}
    else chunks.push(`facet normal ${normal.join(' ')}\nouter loop\nvertex ${a.join(' ')}\nvertex ${b.join(' ')}\nvertex ${c.join(' ')}\nendloop\nendfacet\n`);
    if(i%10000===0)progress('Generating and validating STL',Math.round(i/count*100));
  }
  if(buffer)return buffer;
  chunks.push('endsolid ThreeMelo\n');return chunks.join('');
}

export function convertOBJ(text: string, {scale=1,format='binary' as Format}={}) {
  const parsed=parseOBJ(text),prepared=prepareOBJ(parsed,scale);
  return {data:writeSTL(prepared.positions,format),triangles:prepared.metrics.triangles,vertices:parsed.vertices,format};
}
