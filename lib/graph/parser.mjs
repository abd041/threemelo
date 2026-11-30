/** A closed arithmetic grammar. No code generation, assignments or property lookup. */
/** @type {Readonly<Record<string,[(...args:number[])=>number,number,number?]>>} */
export const FUNCTIONS = Object.freeze({
  sin:[Math.sin,1], cos:[Math.cos,1], tan:[Math.tan,1], asin:[Math.asin,1], acos:[Math.acos,1], atan:[Math.atan,1], atan2:[Math.atan2,2],
  sinh:[Math.sinh,1], cosh:[Math.cosh,1], tanh:[Math.tanh,1], sqrt:[Math.sqrt,1], abs:[Math.abs,1], exp:[Math.exp,1],
  ln:[Math.log,1], log:[Math.log,1], log10:[Math.log10,1], floor:[Math.floor,1], ceil:[Math.ceil,1], round:[Math.round,1],
  min:[Math.min,2,8], max:[Math.max,2,8], sign:[Math.sign,1],
});
const ALLOWED = new Set(['x','y','z','u','v','t','a','b','c','k']);
/** @param {string} source */
export function normalize(source) {
  return source.replace(/π/g,'pi').replace(/²/g,'^2').replace(/³/g,'^3').replace(/[−–]/g,'-').replace(/[×·]/g,'*').replace(/÷/g,'/');
}
/** @param {string} source
 * @param {string[]} variables
 * @returns {(environment:Record<string,number>)=>number} */
export function compile(source, variables = ['x','y']) {
  if (typeof source !== 'string' || !source.trim() || source.length > 300) throw Error('Enter an expression of 1–300 characters.');
  if (!Array.isArray(variables) || variables.some(v => !ALLOWED.has(v))) throw Error('Unsupported variable definition.');
  const allowed = new Set(variables), text = normalize(source).toLowerCase(), tokens = [];
  let cursor = 0;
  const fail = (message, at = tokens[pos]?.at ?? text.length) => { throw Error(`${message} At character ${at + 1} of the normalized expression.`); };
  let pos = 0, depth = 0, nodes = 0;
  while (cursor < text.length) {
    if (/\s/.test(text[cursor])) { cursor++; continue; }
    const at = cursor, match = text.slice(cursor).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|^[a-z]+\d*|^[+\-*/^(),]/);
    if (!match) fail(`Unsupported character “${text[cursor]}”.`, cursor);
    const value = match[0]; cursor += value.length;
    if (/^[a-z]/.test(value) && !allowed.has(value) && !Object.hasOwn(FUNCTIONS,value) && !['pi','e'].includes(value)) {
      // Only runs of explicitly allowed single-letter variables can imply multiplication.
      if ([...value].every(v => allowed.has(v))) [...value].forEach((v,i) => tokens.push({value:v,at:at+i}));
      else fail(`Unknown name “${value}”. Allowed variables: ${variables.join(', ') || 'none'}.`, at);
    } else tokens.push({value,at});
    if (tokens.length > 256) fail('Expression is too complex; use at most 256 tokens.',at);
  }
  const peek = () => tokens[pos]?.value;
  const eat = v => peek() === v ? (pos++,true) : false;
  const node = fn => { if (++nodes > 192) fail('Expression is too complex.'); return fn; };
  function nested(fn) { if (++depth > 32) fail('Nesting exceeds 32 levels.'); const result=fn(); depth--; return result; }
  function atom() {
    const token=tokens[pos++], t=token?.value;
    if(t==='(') { const a=nested(sum); if(!eat(')')) fail('Missing closing parenthesis.'); return a; }
    if(t && /^(\d|\.)/.test(t)) { const n=Number(t); if(!Number.isFinite(n)) fail('Number must be finite.',token.at); return node(()=>n); }
    if(allowed.has(t)) return node(env => Object.hasOwn(env,t) && typeof env[t]==='number' ? env[t] : NaN);
    if(t==='pi'||t==='e') return node(()=>t==='pi'?Math.PI:Math.E);
    if(Object.hasOwn(FUNCTIONS,t)) {
      if(!eat('(')) fail(`Use parentheses after ${t}.`);
      const args=[nested(sum)]; while(eat(',')) { if(args.length>=8) fail('Use at most 8 arguments.'); args.push(nested(sum)); }
      if(!eat(')')) fail('Missing closing parenthesis.');
      const [fn,min,max=min]=FUNCTIONS[t]; if(args.length<min||args.length>max) fail(`${t} expects ${min===max?min:`${min}–${max}`} argument(s).`,token.at);
      return node(env=>fn(...args.map(a=>a(env))));
    }
    fail(`Expected a number, variable or function; found ${t ?? 'end of expression'}.`,token?.at);
  }
  function power() { const a=atom(); if(eat('^')) { const b=nested(unary); return node(e=>a(e)**b(e)); } return a; }
  function unary() { if(eat('-')) { const a=nested(unary); return node(e=>-a(e)); } if(eat('+')) return nested(unary); return power(); }
  function product() {
    let a=unary();
    while(true) {
      const t=peek(), implicit=t==='(' || (t && (/^[a-z]/.test(t) || /^\d|^\./.test(t)));
      if(t!=='*'&&t!=='/'&&!implicit) break;
      if(!implicit) pos++;
      // Adjacent numeric literals are a typo, not implied multiplication.
      if(implicit && /^\d|^\./.test(t) && /^\d|^\./.test(tokens[pos-1]?.value)) fail('Separate numbers with an operator.');
      const b=unary(), previous=a; a=node(e=>t==='/'?previous(e)/b(e):previous(e)*b(e));
    }
    return a;
  }
  function sum() { let a=product(); while(peek()==='+'||peek()==='-') { const op=tokens[pos++].value,b=product(),previous=a; a=node(e=>op==='+'?previous(e)+b(e):previous(e)-b(e)); } return a; }
  const result=sum(); if(pos!==tokens.length) fail(`Unexpected token “${peek()}”.`); return result;
}
