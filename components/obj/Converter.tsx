'use client';
import dynamic from 'next/dynamic';
import {useCallback,useEffect,useRef,useState} from 'react';
import {MAX_BYTES,PREVIEW_LIMIT,units,scaleFactor,outputName,sampleOBJ} from '../../lib/obj/settings.ts';
import type {Format,Unit} from '../../lib/obj/settings.ts';
import type {Model,Request,Response} from '../../lib/obj/protocol.ts';
import {track,trackDownload} from '../../lib/analytics.mjs';
import PreviewBoundary from './PreviewBoundary';
const Preview=dynamic(()=>import('./Preview'),{ssr:false,loading:()=> <div className="oc-empty" role="status">Loading interactive preview…</div>});
const number=(n:number)=>Number(n.toPrecision(6)).toLocaleString('en-US',{maximumSignificantDigits:6});
const bytes=(n:number)=>n<1024?`${n} bytes`:`${number(n/(n>=1048576?1048576:1024))} ${n>=1048576?'MiB':'KiB'}`;
const event=(name:string,detail?:string)=>track(`obj_to_stl_${name}`,{tool:'obj-to-stl',detail});
type Result={blob:Blob;model:Model;factor:number;format:Format;file:File};
export default function Converter(){
  const [file,setFile]=useState<File|null>(null),[model,setModel]=useState<Model|null>(null),[result,setResult]=useState<Result|null>(null);
  const [scale,setScale]=useState('1'),[source,setSource]=useState<Unit>('unitless'),[target,setTarget]=useState<Unit>('unitless'),[format,setFormat]=useState<Format>('binary'),[name,setName]=useState('model.stl');
  const [busy,setBusy]=useState(false),[status,setStatus]=useState('Select an OBJ file or explore the sample.'),[percent,setPercent]=useState<number|undefined>(),[error,setError]=useState(''),[drag,setDrag]=useState(false),[outdated,setOutdated]=useState(false);
  const worker=useRef<Worker|null>(null),id=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null),timeout=useRef<ReturnType<typeof setTimeout>|null>(null),lastExport=useRef(false),input=useRef<HTMLInputElement>(null),urls=useRef(new Map<string,ReturnType<typeof setTimeout>>()),opened=useRef(false);
  let factor:number|undefined,scaleError='';try{factor=scaleFactor(source,target,Number(scale));}catch(e){scaleError=(e as Error).message;}
  const stop=useCallback(()=>{id.current++;worker.current?.terminate();worker.current=null;if(timer.current)clearTimeout(timer.current);if(timeout.current)clearTimeout(timeout.current);},[]);
  useEffect(()=>{if(!opened.current){event('tool_open');opened.current=true;}const activeUrls=urls.current;return()=>{stop();for(const [url,t]of activeUrls){clearTimeout(t);URL.revokeObjectURL(url);}activeUrls.clear();};},[stop]);
  const run=useCallback((selected:File,applied:number,encoding:Format,exporting:boolean)=>{
    stop();const job=id.current;lastExport.current=exporting;setBusy(true);setError('');setPercent(undefined);setStatus(exporting?'Starting conversion…':'Reading file locally…');
    if(exporting){setResult(null);event('conversion_started',encoding);}
    const fail=(message:string)=>{if(job!==id.current)return;stop();setBusy(false);setError(message);setStatus('Operation failed. Review the message and retry.');event('conversion_failed','processing');};
    try {
      const w=new Worker(new URL('./worker.ts',import.meta.url));worker.current=w;
      timeout.current=setTimeout(()=>fail('Processing timed out after two minutes. Try a simpler mesh or retry on a device with more memory.'),120000);
      w.onmessage=({data:m}:{data:Response})=>{
        if(job!==id.current||m.id!==job)return;
        if(m.kind==='progress'){setStatus(m.message);setPercent(m.percent);return;}
        if(m.kind==='error'){fail(m.message);return;}
        stop();setBusy(false);setPercent(undefined);setModel(m.model);setStatus(exporting?'Conversion complete. Download your STL below.':'Model inspected. Review settings, then convert.');
        if(m.blob){setResult({blob:m.blob,model:m.model,factor:applied,format:encoding,file:selected});setOutdated(false);event('conversion_completed',encoding);}
      };
      w.onerror=()=>fail('Background processing failed. Retry the operation or use a smaller OBJ file.');
      w.onmessageerror=()=>fail('The browser could not transfer the model. Try a smaller file.');
      w.postMessage({id:job,file:selected,scale:applied,format:encoding,export:exporting} satisfies Request);
    }catch{fail('A background worker could not start. Check browser permissions, reload the page and retry.');}
  },[stop]);
  useEffect(()=>{
    stop();setModel(null);setBusy(false);
    if(file&&factor!==undefined){setBusy(true);setStatus('Preparing updated geometry…');timer.current=setTimeout(()=>run(file,factor,format,false),250);}
    return stop;
  },[file,factor,scale,source,target,format,run,stop]);
  function invalidate(){stop();setBusy(false);setResult(null);setOutdated(!!result||outdated);setError('');setModel(null);}
  function select(f?:File){
    if(!f)return;invalidate();setFile(null);
    if(!/\.obj$/i.test(f.name)||!f.size||f.size>MAX_BYTES){setError('Choose one non-empty .obj file up to 50 MB (52,428,800 bytes). Its contents will also be validated.');setStatus('File not selected.');return;}
    setFile(f);setName(outputName(f.name));setOutdated(false);event('file_selected',f.size<1048576?'under-1m':f.size<10485760?'1-to-10m':'10-to-50m');
  }
  function clear(reset=false){stop();setFile(null);setModel(null);setResult(null);setError('');setBusy(false);setOutdated(false);setStatus('Select an OBJ file or explore the sample.');if(input.current)input.current.value='';if(reset){setScale('1');setSource('unitless');setTarget('unitless');setFormat('binary');setName('model.stl');}}
  function cancel(){stop();setBusy(false);setStatus('Operation cancelled. Retry when ready.');}
  function download(){if(!result)return;const url=URL.createObjectURL(result.blob),a=document.createElement('a');a.href=url;a.download=outputName(name);trackDownload(a.download);a.click();urls.current.set(url,setTimeout(()=>{URL.revokeObjectURL(url);urls.current.delete(url);},30000));event('download',result.format);}
  const health=model?.health,issues=health&&(health.boundaryEdges||health.nonManifoldEdges||health.inconsistentEdges||health.duplicateTriangles);
  return <section className="oc" aria-label="OBJ to STL workspace">
    <div className="oc-topline"><span>OBJ <span aria-hidden="true">→</span> STL <b>Local conversion</b></span><button onClick={()=>clear(true)}>Reset workspace</button></div>
    <div className="oc-layout">
      <section className="oc-upload oc-panel" aria-labelledby="oc-upload-title"><h2 id="oc-upload-title"><span>01</span> Select your model</h2>
        <div className={`oc-drop ${drag?'oc-drag':''}`} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setDrag(false);}} onDrop={e=>{e.preventDefault();setDrag(false);if(e.dataTransfer.files.length!==1){setError('Select one OBJ file at a time.');return;}select(e.dataTransfer.files[0]);}}>
          <span className="oc-file-icon" aria-hidden="true">OBJ</span><strong>Drop an OBJ file here</strong><span className="oc-help">Polygon mesh · up to 50 MB</span>
          <button className="button" onClick={()=>input.current?.click()}>{file?'Replace OBJ file':'Choose OBJ file'}</button>
          <input ref={input} hidden type="file" accept=".obj" aria-label="Choose OBJ file" onChange={e=>{select(e.target.files?.[0]);e.target.value='';}}/>
        </div>
        <button className="oc-sample" onClick={()=>{event('sample_used');select(new File([sampleOBJ],'sample-cube.obj',{type:'text/plain'}));}}>Try Sample OBJ <span aria-hidden="true">↗</span></button>
        <p className="oc-help">Your file is processed on this device. No account or file upload is needed.</p>
        {file&&<div className="oc-selected"><strong>{file.name}</strong><span>{bytes(file.size)} · {model?'Wavefront OBJ detected':'OBJ selected; validation pending'}</span><button onClick={()=>clear()}>Remove file</button></div>}
      </section>
      <section className="oc-summary oc-panel" aria-labelledby="oc-summary-title"><h2 id="oc-summary-title"><span>02</span> Model summary</h2>
        {model?<><dl className="oc-stats"><div><dt>Vertices</dt><dd>{number(model.vertices)}</dd></div><div><dt>Polygon faces</dt><dd>{number(model.faces)}</dd></div><div><dt>Triangles</dt><dd>{number(model.metrics.triangles)}</dd></div><div><dt>Binary STL estimate</dt><dd>{bytes(84+50*model.metrics.triangles)}</dd></div></dl><p className="oc-help">Original W × H × D: {model.sourceDimensions.map(number).join(' × ')} coordinate units.</p></>:<p className="oc-help">Vertex count, triangle count and dimensions appear after inspection.</p>}
      </section>
      <section className="oc-view oc-panel" aria-labelledby="oc-view-title"><h2 id="oc-view-title"><span>03</span> Geometry preview <small>Materials are not exported</small></h2>
        {model?.preview?<PreviewBoundary><Preview model={model}/></PreviewBoundary>:<div className="oc-empty"><span className="oc-cube" aria-hidden="true">◇</span><strong>{busy?'Preparing your model…':model?'Preview skipped for this large model':'See your geometry before you export'}</strong><p>{model?`Preview is limited to ${number(PREVIEW_LIMIT)} triangles. All ${number(model.metrics.triangles)} triangles remain available for export.`:'Choose a file or try the sample to rotate, zoom and inspect the surface.'}</p></div>}
      </section>
      <section className="oc-settings oc-panel" aria-labelledby="oc-settings-title"><h2 id="oc-settings-title"><span>04</span> Conversion settings</h2>
        <div className="oc-field"><label htmlFor="oc-format">STL format</label><select id="oc-format" value={format} onChange={e=>{invalidate();setFormat(e.target.value as Format);}}><option value="binary">Binary STL (recommended)</option><option value="ascii">ASCII STL (readable text)</option></select></div><p className="oc-help">Both contain the same triangles. Binary is smaller; ASCII can be read in a text editor.</p>
        <div className="oc-fields"><div className="oc-field"><label htmlFor="oc-source">Source units</label><select id="oc-source" value={source} onChange={e=>{invalidate();setSource(e.target.value as Unit);}}>{Object.entries(units).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div><div className="oc-field"><label htmlFor="oc-target">Target units</label><select id="oc-target" value={target} onChange={e=>{invalidate();setTarget(e.target.value as Unit);}}>{Object.entries(units).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div></div>
        <p className="oc-help">OBJ and STL do not reliably record units. Choose both units only if you know the source measurement system.</p>
        <label className="oc-field">Custom scale multiplier<input type="number" step="any" value={scale} aria-invalid={!!scaleError} aria-describedby="oc-scale-help" onChange={e=>{invalidate();setScale(e.target.value);}}/></label>
        <p className="oc-help" id="oc-scale-help">Applied once: unit ratio × custom multiplier = <strong>{factor===undefined?'invalid':number(factor)}</strong>.</p>
        <button onClick={()=>{if(scale==='1'&&source==='unitless'&&target==='unitless')return;invalidate();setScale('1');setSource('unitless');setTarget('unitless');}}>Reset to original scale</button>
        {scaleError&&<p role="alert" className="oc-error">{scaleError}</p>}
        {model&&factor!==undefined&&<p className="oc-dimensions">Output W × H × D <strong>{model.metrics.dimensions.map(number).join(' × ')} {target==='unitless'?'coordinate units':target}</strong></p>}
        <label className="oc-field">Output filename<input value={name} maxLength={180} onChange={e=>setName(e.target.value)}/></label><p className="oc-help">Downloads as {outputName(name)}</p>
      </section>
      <div className="oc-convert oc-panel"><button className="button" disabled={!file||busy||factor===undefined||!model} onClick={()=>file&&factor!==undefined&&run(file,factor,format,true)}>Convert OBJ to STL</button><p className="oc-help">Geometry only. No mesh repair or automatic unit assumptions.</p></div>
    </div>
    <div className="oc-status"><p role="status" aria-live="polite">{status}{busy&&percent!==undefined?` · ${percent}%`:''}</p>{busy&&<><progress aria-label={status} max={100} value={percent}/><button onClick={cancel}>Cancel operation</button></>}{!busy&&file&&factor!==undefined&&(!model||error)&&<button onClick={()=>run(file,factor,format,lastExport.current)}>Retry operation</button>}</div>
    {error&&<p role="alert" className="oc-error">{error}</p>}
    {outdated&&!result&&<p className="oc-warning">Settings changed. The previous download has been cleared; convert again for an updated STL.</p>}
    {model&&<section className="oc-diagnostics oc-panel" aria-labelledby="oc-health-title"><h2 id="oc-health-title">Geometry diagnostics</h2><p className={issues?'oc-warning':'oc-health'}>{!health?'Extended diagnostics skipped due to size':health.nonManifoldEdges?'Non-manifold edges detected':health.boundaryEdges?'Open boundaries detected':issues||model.metrics.degenerate?'Potential geometry issues':'No issues detected by supported checks'}</p>
      <dl className="oc-stats"><div><dt>Zero-area triangles</dt><dd>0 (rejected on import)</dd></div><div><dt>Very thin triangles</dt><dd>{number(model.metrics.degenerate)}</dd></div>{health&&Object.entries({ 'Boundary edges':health.boundaryEdges,'Non-manifold edges':health.nonManifoldEdges,'Winding conflicts':health.inconsistentEdges,'Duplicate triangles':health.duplicateTriangles,'Connected components':health.components}).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{number(value)}</dd></div>)}</dl>
      <p className="oc-help">Edges match exactly equal exported float32 coordinates (zero tolerance). Components share edges. These checks do not prove printability, watertightness, vertex manifoldness or absence of self-intersections. Nothing is repaired automatically.</p>
      {model.warnings.length>0&&<ul className="oc-warnings">{model.warnings.map(w=><li key={w}>{w}</li>)}</ul>}
    </section>}
    {result&&<section className="oc-result oc-panel" aria-labelledby="oc-result-title"><span className="oc-tag">STL CREATED</span><h2 id="oc-result-title">Conversion complete</h2><p>{result.file.name} → <strong>{outputName(name)}</strong></p>
      <dl className="oc-stats"><div><dt>Source</dt><dd>OBJ · {bytes(result.file.size)}</dd></div><div><dt>Output</dt><dd>{result.format==='binary'?'Binary':'ASCII'} STL · {bytes(result.blob.size)}</dd></div><div><dt>Exported triangles</dt><dd>{number(result.model.metrics.triangles)}</dd></div><div><dt>Applied scale</dt><dd>{number(result.factor)}×</dd></div><div><dt>Output W × H × D</dt><dd>{result.model.metrics.dimensions.map(number).join(' × ')} {target==='unitless'?'units':target}</dd></div><div><dt>Processing duration</dt><dd>{(result.model.duration/1000).toFixed(2)} s</dd></div></dl>
      <div className="oc-actions"><button className="button" onClick={download}>Download STL</button><button onClick={()=>document.querySelector('#oc-settings-title')?.scrollIntoView({block:'center'})}>Change conversion settings</button><button onClick={()=>clear()}>Convert another file</button></div>
      <p className="oc-help">Review the diagnostics above. To continue in another tool, download the STL and select it there; files are not transferred automatically.</p>
      <div className="oc-next">{[['stl-viewer','Inspect STL'],['stl-volume-calculator','Calculate STL volume'],['3d-printing-cost-calculator','Estimate 3D printing cost']].map(([slug,label])=><a key={slug} href={`/${slug}/`} onClick={()=>event('related_tool_clicked',slug)}>{label} ↗</a>)}</div>
    </section>}
  </section>;
}
