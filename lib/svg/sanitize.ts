import {DOMParser,XMLSerializer} from '@xmldom/xmldom';
import {limits,type SourceInfo} from './config.ts';
const numbers=/[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/gi;
const primitives=new Set(['path','rect','circle','ellipse','polygon','polyline']);
const allowed=new Set(['svg','g',...primitives]);
const numeric=new Set(['x','y','width','height','rx','ry','r','cx','cy']);
const attrs=new Set([...numeric,'d','points','transform','viewBox','preserveAspectRatio','fill','fill-rule','opacity','fill-opacity','display','visibility']);
const styleAttrs=new Set(['fill','fill-rule','opacity','fill-opacity','display','visibility','stroke','stroke-width']);
const escape=(v:string)=>v.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
function checkNumbers(value:string) { for(const token of value.match(numbers)||[]) if(!Number.isFinite(+token)||Math.abs(+token)>limits.coordinate) throw Error('SVG coordinates must be finite and within ±1,000,000.'); }
function checkPath(d:string) {
  const tokens=d.match(/[a-zA-Z]|[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g)||[];
  if(d.replace(/[a-zA-Z]|[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g,'').replace(/[\s,]/g,'')) throw Error('Invalid path data. Export clean SVG paths from your vector editor.');
  const arities:Record<string,number>={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0};
  let i=0,segments=0;
  if(tokens.length&&!/^[mM]$/.test(tokens[0]||'')) throw Error('Each path must start with a move command.');
  while(i<tokens.length) {
    const cmd=tokens[i++].toUpperCase(),arity=arities[cmd];
    if(arity===undefined) throw Error('Unsupported or malformed SVG path command.');
    const start=i;while(i<tokens.length&&!/^[a-zA-Z]$/.test(tokens[i])) i++;
    if(arity?(i-start===0||(i-start)%arity!==0):i!==start) throw Error('An SVG path command has missing or extra coordinates.');
    if(cmd==='A') for(let j=start;j<i;j+=7) if(+tokens[j]<0||+tokens[j+1]<0||!['0','1'].includes(tokens[j+3])||!['0','1'].includes(tokens[j+4])) throw Error('Invalid elliptical arc radii or flags.');
    segments+=arity?(i-start)/arity:1;
  }
  return segments;
}
export function sanitizeSVG(text:string):SourceInfo {
  if(typeof text!=='string'||new TextEncoder().encode(text).length>limits.bytes) throw Error('Choose an SVG under 500 KB.');
  if(/<!DOCTYPE|<!ENTITY|<\s*(?:[\w-]+:)?(?:script|foreignObject|iframe|object|embed|animate\w*|set|style)\b/i.test(text)) throw Error('Unsafe SVG content: remove scripts, embedded HTML, animation and entity declarations.');
  // Preflight before XML parsing bounds parser allocation and recursion, including ignored elements.
  if((text.match(/</g)||[]).length>limits.elements*3) throw Error('Too many SVG elements. Limit the file to 500 elements.');
  let depth=0;for(const m of text.matchAll(/<\s*(\/?)([\w:-]+)[^>]*>/g)){if(m[1])depth--;else if(!m[0].endsWith('/>'))depth++;if(depth>limits.nesting)throw Error('SVG nesting exceeds 32 levels. Flatten groups first.');}
  const parser=new DOMParser({onError:(level,message)=>{throw Error(`Invalid SVG XML (${level}): ${message.slice(0,100)}`);}});
  const doc=parser.parseFromString(text,'image/svg+xml'),root=doc.documentElement;
  if(!root||root.tagName!=='svg'||(root.namespaceURI&&root.namespaceURI!=='http://www.w3.org/2000/svg')) throw Error('Choose an SVG document with a normal SVG root.');
  const warnings=new Set<string>();let elements=0,shapes=0,commands=0;
  function visit(node:NonNullable<typeof root>,level:number):string {
    if(++elements>limits.elements||level>limits.nesting) throw Error('SVG exceeds 500 elements or 32 nested groups.');
    const tag=node.tagName;
    const values:Record<string,string>={};
    for(let i=0;i<node.attributes.length;i++) {
      const a=node.attributes.item(i)!;
      if(/^on/i.test(a.name)||/^(?:href|xlink:href|src)$/i.test(a.name)||/url\s*\(|@import|javascript:|data:/i.test(a.value)) throw Error('External references, event handlers and URL-based paint are unsupported. Use self-contained filled paths.');
      if(a.name==='style') {
        for(const entry of a.value.split(';').filter(s=>s.trim())){const colon=entry.indexOf(':');if(colon<0)throw Error('Invalid inline SVG style.');const k=entry.slice(0,colon).trim(),v=entry.slice(colon+1).trim();if(styleAttrs.has(k))values[k]=v;else warnings.add(`Unsupported style “${k}” was removed. Convert its visual effect to paths.`);}
      } else if(attrs.has(a.name)||a.name==='stroke'||a.name==='stroke-width') {if(values[a.name]===undefined)values[a.name]=a.value;}
      else if(!['xmlns','xmlns:xlink','id','version'].includes(a.name)) warnings.add(`Unsupported attribute “${a.name}” was removed. Inspect the 2D preview.`);
    }
    // Inspect every child for unsafe content, even within unsupported elements.
    let children='';for(let i=0;i<node.childNodes.length;i++){const c=node.childNodes.item(i);if(c?.nodeType===1)children+=visit(c as NonNullable<typeof root>,level+1);}
    if(!allowed.has(tag)){if(!['title','desc','metadata'].includes(tag))warnings.add(`Unsupported <${tag}> was omitted. Convert text, strokes, clipping and effects to filled paths.`);return '';}
    if(values.stroke&&values.stroke!=='none')warnings.add('Strokes are not extruded. Convert strokes to filled outlines in your vector editor.');
    delete values.stroke;delete values['stroke-width'];
    for(const [key,value] of Object.entries(values)) {
      if(numeric.has(key)){if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?(?:px|mm|cm|in|pt|pc)?$/i.test(value.trim()))throw Error(`Use absolute numeric ${key} values, not percentages or CSS expressions.`);checkNumbers(value);if(['width','height','rx','ry','r'].includes(key)&&parseFloat(value)<0)throw Error('Shape sizes must not be negative.');}
      if(['d','points','transform','viewBox'].includes(key)){checkNumbers(value);if(/NaN|Infinity/i.test(value))throw Error('SVG coordinates must be finite.');}
      if(key==='fill-rule'&&!['evenodd','nonzero'].includes(value))throw Error('Use nonzero or evenodd fill rules.');
      if(key==='fill'&&!/^(?:none|#[a-f\d]{3,8}|[a-z]+|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%]+\))$/i.test(value))throw Error('Use a solid fill color or none.');
      if(['opacity','fill-opacity'].includes(key)&&(!Number.isFinite(+value)||+value<0||+value>1))throw Error('Opacity must be between zero and one.');
      if(key==='transform') {const residual=value.replace(/(?:matrix|translate|scale|rotate|skewX|skewY)\s*\([^)]*\)/g,'').trim();if(residual)throw Error('Unsupported SVG transform.');for(const t of value.matchAll(/(\w+)\s*\(([^)]*)\)/g)){const ns=t[2].match(numbers)||[],expected:Record<string,number[]>={matrix:[6],translate:[1,2],scale:[1,2],rotate:[1,3],skewX:[1],skewY:[1]};if(!expected[t[1]]?.includes(ns.length)||t[2].replace(numbers,'').replace(/[\s,]/g,''))throw Error('Malformed SVG transform.');}}
    }
    if(values.display==='none'||(values.opacity!==undefined&&+values.opacity===0))return '';
    if(tag==='path'){commands+=checkPath(values.d||'');if(values.d&&!/[zZ]\s*$/.test(values.d))warnings.add('Open filled paths are implicitly closed, following SVG fill behavior. Inspect the resulting outline.');}
    if(tag==='polygon'||tag==='polyline'){const pts=(values.points||'').match(numbers)||[];commands+=pts.length/2;if(pts.length<6||pts.length%2||(values.points||'').replace(numbers,'').replace(/[\s,]/g,''))throw Error('Polygons need at least three complete coordinate pairs.');if(tag==='polyline')warnings.add('Filled polylines are closed for extrusion.');}
    if(commands>limits.commands)throw Error('SVG exceeds 12,000 path segments. Simplify the outlines.');
    if(primitives.has(tag))shapes++;
    if(tag==='svg') {
      const vb=(values.viewBox||'').trim().split(/[\s,]+/).map(Number);
      if(values.viewBox&&(vb.length!==4||vb.some(v=>!Number.isFinite(v))||vb[2]<=0||vb[3]<=0))throw Error('viewBox must contain x, y and positive width and height.');
      if(level>0)throw Error('Nested SVG viewports are not supported. Flatten them to transformed groups first.');
      // Root viewBox changes the viewport, not the occupied outline bounds used for requested mm sizing.
      if(values.preserveAspectRatio==='none'&&values.width&&values.height&&vb.length===4){const w=physical(values.width),h=physical(values.height);children=`<g transform="scale(${w/vb[2]} ${h/vb[3]})">${children}</g>`;}
    }
    const attr=Object.entries(values).map(([k,v])=>`${k}="${escape(v)}"`).join(' ');
    return `<${tag}${tag==='svg'?' xmlns="http://www.w3.org/2000/svg"':''} ${attr}>${children}</${tag}>`;
  }
  const svg=visit(root,0);
  // Reparse our allowlisted output; never insert the uploaded markup into a page DOM.
  new XMLSerializer().serializeToString(parser.parseFromString(svg,'image/svg+xml'));
  return {svg,warnings:[...warnings],elements,shapes,viewBox:root.getAttribute('viewBox')||'Not specified',dimensions:[root.getAttribute('width'),root.getAttribute('height')].filter(Boolean).join(' × ')||'No physical dimensions',bytes:new TextEncoder().encode(text).length};
}
function physical(v:string){const n=parseFloat(v);return n*(v.endsWith('mm')?96/25.4:v.endsWith('cm')?960/25.4:v.endsWith('in')?96:v.endsWith('pt')?96/72:v.endsWith('pc')?16:1);}
