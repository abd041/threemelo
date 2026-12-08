'use client';
import {useEffect,useRef,useState} from 'react';
import {createViewer} from '../stl/engine.js';
import type {Model} from '../../lib/obj/protocol.ts';
export default function Preview({model}:{model:Model}) {
  const host=useRef<HTMLDivElement>(null),panel=useRef<HTMLDivElement>(null),engine=useRef<ReturnType<typeof createViewer>|null>(null);
  const [error,setError]=useState(''),[status,setStatus]=useState('Loading 3D preview…'),[ready,setReady]=useState(false),[wire,setWire]=useState(false),[grid,setGrid]=useState(true),[axes,setAxes]=useState(true),[full,setFull]=useState(false);
  useEffect(()=>{
    try {engine.current=createViewer(host.current,{measurements:()=>{},status:setStatus});setReady(true);setStatus('Full triangle geometry · centered for display');}
    catch {setError('3D preview is unavailable on this device. You can still inspect the statistics, convert and download STL.');}
    const onFull=()=>setFull(document.fullscreenElement===panel.current);
    document.addEventListener('fullscreenchange',onFull);
    return ()=>{document.removeEventListener('fullscreenchange',onFull);engine.current?.dispose();engine.current=null;};
  },[]);
  useEffect(()=>{if(ready&&model.preview)engine.current?.setPositions(model.preview,model.normals,model.previewMetrics);},[model,ready]);
  useEffect(()=>{
    const update=()=>engine.current?.update({mode:wire?'wireframe':'solid',grid,axes,color:'#b0acc7',background:getComputedStyle(document.documentElement).getPropertyValue('--secondary').trim(),shading:'flat'});
    update();const observer=new MutationObserver(update);observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});return()=>observer.disconnect();
  },[wire,grid,axes,ready]);
  async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else if(panel.current?.requestFullscreen)await panel.current.requestFullscreen();else setStatus('Fullscreen is unavailable in this browser.');}catch{setStatus('Fullscreen could not be opened in this browser.');}}
  return <div className="oc-preview" ref={panel}>
    <div className="oc-preview-toolbar" aria-label="Preview controls">
      <button disabled={!ready} onClick={()=>engine.current?.fit()}>Reset camera</button>
      <button disabled={!ready} onClick={()=>engine.current?.fit()}>Fit model</button>
      <button disabled={!ready} aria-pressed={wire} onClick={()=>setWire(!wire)}>Wireframe</button>
      <button disabled={!ready} aria-pressed={grid} onClick={()=>setGrid(!grid)}>Grid</button>
      <button disabled={!ready} aria-pressed={axes} onClick={()=>setAxes(!axes)}>Axes</button>
      <button onClick={fullscreen}>{full?'Exit fullscreen':'Fullscreen'}</button>
    </div>
    {error?<p className="oc-empty" role="status">{error}</p>:<div className="oc-canvas" ref={host}/>}
    <div className="oc-preview-toolbar">
      {['Front','Top','Right','Isometric'].map(view=><button key={view} disabled={!ready} onClick={()=>engine.current?.fit(view)}>{view==='Right'?'Side':view}</button>)}
      <button disabled={!ready} onClick={()=>engine.current?.zoom(1.25)} aria-label="Zoom in">+</button><button disabled={!ready} onClick={()=>engine.current?.zoom(.8)} aria-label="Zoom out">−</button>
    </div>
    <p className="oc-help">Drag to rotate · right-drag to pan · scroll or pinch to zoom · two fingers to pan. Focus the canvas for arrow-key rotation and +/− zoom.</p>
    <p className="oc-help" role="status">{status}</p>
  </div>;
}
