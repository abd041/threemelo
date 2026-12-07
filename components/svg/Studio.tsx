'use client';
import {useEffect,useRef,useState} from 'react';
import {defaults,limits,safeFilename,type Settings as Values,type Response,type Request,type Result} from '../../lib/svg/config';
import {samples} from '../../lib/svg/samples';
import {track,trackDownload} from '../../lib/analytics.mjs';
import {Panel} from './Fields';
import Settings from './Settings';
import Diagnostics from './Diagnostics';
import Preview from './Preview';
export default function Studio() {
  const [source,setSource]=useState<{svg:string;name:string}|null>(null),[settings,setSettings]=useState<Values>({...defaults}),[result,setResult]=useState<Result|null>(null),[markup,setMarkup]=useState(''),[status,setStatus]=useState('Choose an SVG or try an original sample.'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[exporting,setExporting]=useState(false),[format,setFormat]=useState<'stl'|'ascii'>('stl'),[name,setName]=useState('threemelo-model'),[downloaded,setDownloaded]=useState(false);
  const worker=useRef<Worker|null>(null),deadline=useRef<ReturnType<typeof setTimeout>|null>(null),autoSize=useRef(false),last=useRef(''),filename=useRef(''),version=useRef(0);
  function send(message:Request){worker.current?.postMessage(message);}
  function stop(){worker.current?.terminate();worker.current=null;if(deadline.current)clearTimeout(deadline.current);}
  useEffect(()=>{
    if(!source){stop();setResult(null);setBusy(false);return;}
    const key=JSON.stringify([source.svg,settings]);if(key===last.current)return;
    last.current='';stop();setBusy(true);setExporting(false);setDownloaded(false);setError('');setStatus('Preparing conversion…');
    const timer=setTimeout(()=>{
      try{
        const w=new Worker(new URL('./worker.ts',import.meta.url));worker.current=w;
        const fail=(message:string)=>{if(worker.current!==w)return;setError(message);setStatus('Conversion failed. Adjust the file or settings and try again.');setBusy(false);setExporting(false);stop();track('svg_conversion_failed',{});};
        w.onerror=()=>fail('Conversion worker could not run. Reload the page or try a browser with Web Worker support.');
        w.onmessage=(e:MessageEvent<Response>)=>{if(worker.current!==w)return;const data=e.data;
          if(data.kind==='progress')setStatus(data.message);
          if(data.kind==='error')fail(data.message);
          if(data.kind==='result'){
            if(deadline.current)clearTimeout(deadline.current);const r=data.result;
            last.current=JSON.stringify([source.svg,r.settings]);setSettings(r.settings);setResult(r);setBusy(false);setStatus(`Model generated: ${r.metrics.triangles.toLocaleString()} triangles. ${r.status==='passed'?'Available mesh checks passed.':'Review geometry warnings.'}`);track('svg_conversion_completed',{});if(r.warnings.length)track('svg_validation_warning',{});
          }
          if(data.kind==='export'){
            if(deadline.current)clearTimeout(deadline.current);const url=URL.createObjectURL(data.blob),a=document.createElement('a');a.href=url;a.download=filename.current;trackDownload(a.download);a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);setExporting(false);setDownloaded(true);setStatus('STL download prepared. Import into your slicer using millimeters.');track('svg_stl_downloaded',{});
          }
        };
        deadline.current=setTimeout(()=>fail('Conversion exceeded 15 seconds. Simplify the SVG or reduce curve resolution.'),limits.timeMs);
        send({kind:'convert',svg:source.svg,settings,autoSize:autoSize.current});autoSize.current=false;track('svg_conversion_started',{});
      }catch{setBusy(false);setError('This browser could not start a conversion worker. Try a current browser with Web Worker support.');}
    },250);
    return()=>{clearTimeout(timer);};
  },[source,settings]);
  useEffect(()=>()=>{version.current++;stop();},[]);
  function load(svg:string,title:string){version.current++;last.current='';autoSize.current=true;setSource({svg,name:title});setName(title.replace(/\.svg$/i,''));setError('');}
  async function file(file:File|undefined){if(!file)return;const token=++version.current;try{if(file.size>limits.bytes||!/\.svg$/i.test(file.name))throw Error('Choose an SVG file under 500 KB.');const text=await file.text();if(token!==version.current)return;load(text,file.name);track('svg_file_selected',{});}catch(e){if(token===version.current)setError(e instanceof Error?e.message:'Unable to read this file.');}}
  function remove(){version.current++;stop();last.current='';setSource(null);setResult(null);setError('');setBusy(false);setExporting(false);setDownloaded(false);setStatus('SVG removed. Choose another file or sample.');}
  function reset(){remove();setSettings({...defaults});setMarkup('');setName('threemelo-model');setFormat('stl');}
  function download(){if(!result||busy||exporting||!worker.current)return;filename.current=safeFilename(name,result.settings);setExporting(true);setStatus('Serializing STL…');deadline.current=setTimeout(()=>{stop();setExporting(false);setError('Export timed out. Reload a sample or simplify your model.');},limits.timeMs);send({kind:'export',format});}
  return <section className="sx-studio" aria-label="SVG to STL conversion workspace" aria-busy={busy||exporting}>
    <div className="sx-heading"><div><span className="sx-eyebrow">VECTOR TO SOLID</span><h2>Make your outline dimensional.</h2></div><button onClick={reset}>Reset workspace</button></div>
    <div className="sx-layout"><aside className="sx-controls">
      <Panel title="SVG input" open><div className="sx-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void file(e.dataTransfer.files[0]);}}><label className="sx-field">{source?'Replace SVG':'Upload SVG'}<input type="file" accept=".svg,image/svg+xml" onChange={e=>{void file(e.target.files?.[0]);e.target.value='';}}/></label><p>Drop your SVG here · up to 500 KB</p></div><p className="sx-help">Private by design: files are processed in this tab. Artwork and geometry are never uploaded or saved by this tool.</p>
        <details><summary>Paste SVG markup</summary><label className="sx-field">SVG markup<textarea maxLength={limits.bytes} value={markup} onChange={e=>setMarkup(e.target.value)} rows={5} spellCheck={false}/></label><button disabled={!markup.trim()} onClick={()=>load(markup,'pasted-artwork')}>Convert pasted SVG</button></details>
        <div className="sx-samples" aria-label="Original sample library">{samples.map((sample,i)=><button key={sample.name} onClick={()=>{version.current++;load(sample.svg,sample.name);track('svg_sample_loaded',{});}}><img src={`/examples/svg/sample-${i+1}.svg`} width={60} height={42} alt=""/><span>{sample.name}</span></button>)}</div>
        {source&&<><p className="sx-filename">{source.name}</p><button onClick={remove}>Remove SVG</button></>}
        {result&&<div className="sx-help"><p>{result.source.bytes.toLocaleString()} bytes · {result.source.shapes} detected shapes · {result.source.elements} elements</p><p>viewBox: {result.source.viewBox}<br/>Source size: {result.source.dimensions}</p></div>}
      </Panel>
      <fieldset disabled={exporting}><legend className="sx-sr">Conversion settings</legend><Settings value={settings} change={patch=>setSettings(s=>({...s,...patch}))} reset={()=>{autoSize.current=true;last.current='';setSettings({...defaults});}}/></fieldset>
    </aside><div className="sx-workspace">
      {error&&<p className="sx-notice" role="alert">{error}</p>}
      {busy&&result&&<p className="sx-help">Updating geometry. The previous model remains visible until the new conversion finishes.</p>}
      {result?<Preview result={result} orientation={result.settings.orientation}/>:<div className="sx-empty"><img src="/examples/svg/preview.webp" width={1200} height={760} alt="A flat keychain outline beside an extruded keychain model"/><div><h3>{busy?'Building your model…':'From a flat outline to a solid model.'}</h3><p>{busy?'Resolving fills and checking the generated mesh.':'Choose a file, paste SVG markup or start with a sample.'}</p>{!busy&&<button className="button" onClick={()=>load(samples[2].svg,samples[2].name)}>Try the keychain sample</button>}</div></div>}
      <p className="sx-status" role="status" aria-live="polite">{status}</p>
      {result&&<Diagnostics result={result}/>}
      <fieldset className="sx-export" disabled={!result||busy||exporting||!!error}><legend>Download STL</legend><div className="sx-two"><label className="sx-field">Filename<input value={name} maxLength={100} onChange={e=>setName(e.target.value)}/></label><label className="sx-field">STL format<select value={format} onChange={e=>setFormat(e.target.value==='ascii'?'ascii':'stl')}><option value="stl">Binary STL · compact</option><option value="ascii">ASCII STL · readable</option></select></label></div>{result&&<p className="sx-help">{safeFilename(name,result.settings)} · {((format==='stl'?result.binaryBytes:result.asciiBytes)/1024).toFixed(1)} KiB · {result.metrics.triangles.toLocaleString()} triangles · {result.status==='passed'?'Checks passed':'Review warnings'}</p>}<button className="button sx-download" onClick={download}>{exporting?'Preparing download…':'Download STL'}</button><p className="sx-help">STL has no unit metadata. Choose millimeters when importing. Binary and ASCII contain the same triangles.</p></fieldset>
      {downloaded&&<section className="sx-next"><h3>What to do next</h3><p>Download your file, then upload it into <a href="/stl-viewer/">STL Viewer</a> to inspect it, <a href="/stl-volume-calculator/">STL Volume Calculator</a> to check volume, or <a href="/3d-printing-cost-calculator/">3D Printing Cost Calculator</a> to estimate expenses. Files are not automatically transferred.</p></section>}
    </div></div>
  </section>;
}
