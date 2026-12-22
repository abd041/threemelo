'use client';
import {useEffect,useRef,useState} from 'react';
function HeroArtwork(){
  return (
    <svg role="img" aria-label="Sculptural violet geometric forms" viewBox="0 0 640 500" width="640" height="500">
      <defs>
        <radialGradient id="hero-bg"><stop stopColor="#35305a"/><stop offset="1" stopColor="#11121e"/></radialGradient>
        <linearGradient id="hero-a" x2="1" y2="1"><stop stopColor="#e2d5ff"/><stop offset=".45" stopColor="#a68af7"/><stop offset="1" stopColor="#5d3fae"/></linearGradient>
        <linearGradient id="hero-b" x2="1" y2="1"><stop stopColor="#9474dc"/><stop offset="1" stopColor="#32245d"/></linearGradient>
        <linearGradient id="hero-c" x2="0" y2="1"><stop stopColor="#c0a3ff"/><stop offset="1" stopColor="#5633a3"/></linearGradient>
        <radialGradient id="hero-ball" cx=".3" cy=".25"><stop stopColor="#e9e0ff"/><stop offset=".3" stopColor="#b9a0ff"/><stop offset="1" stopColor="#4e348b"/></radialGradient>
        <pattern id="hero-grid" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M36 0H0V36" fill="none" stroke="#9792b8" strokeOpacity=".09"/></pattern>
      </defs>
      <rect width="640" height="500" fill="url(#hero-bg)"/>
      <rect width="640" height="500" fill="url(#hero-grid)"/>
      <g fill="none" stroke="#b6a4ed" strokeOpacity=".22"><circle cx="320" cy="246" r="188"/><circle cx="320" cy="246" r="212" strokeDasharray="3 9"/><path d="M320 18V482M87 246H553" strokeDasharray="3 8"/></g>
      <ellipse cx="320" cy="420" rx="172" ry="25" fill="#080910" opacity=".6"/>
      <g transform="translate(320 235)"><path d="M0-156 154-68 0 20-154-68Z M0-100-55-68 0-36 55-68Z" fill="url(#hero-a)" fillRule="evenodd"/><path d="M-154-68 0 20V182L-154 94Z" fill="url(#hero-b)"/><path d="M0 20 154-68V94L0 182Z M51 48 107 16V60L51 92Z" fill="url(#hero-c)" fillRule="evenodd"/><path d="M0-100-55-68 0-36 55-68Z" fill="#35235d"/><path d="M0-100V-36L55-68Z" fill="#6e52b0"/><path d="M51 48 107 16V60L51 92Z" fill="#332153"/><path d="M51 48 107 16V32L51 64Z" fill="#8970d1"/><path d="M-154-68 0 20 154-68M0 20V182" fill="none" stroke="#eee3ff" strokeOpacity=".65" strokeWidth="1.3"/><path d="M-154-68 0-156 154-68 154 94 0 182-154 94Z" fill="none" stroke="#cab5ff" strokeOpacity=".35"/></g>
      <circle cx="488" cy="113" r="35" fill="url(#hero-ball)"/>
      <circle cx="137" cy="339" r="19" fill="url(#hero-ball)"/>
      <g fill="#cbb7ff"><path d="M531 267h24m-12-12v24" stroke="#cbb7ff"/><path d="M95 128h14m-7-7v14" stroke="#cbb7ff"/></g>
      <g fill="#a7a0bf" fontFamily="monospace" fontSize="10"><text x="24" y="35">X / Y / Z</text><text x="24" y="468">01. GEOMETRY STUDY</text><text x="520" y="468">PERSPECTIVE</text></g>
    </svg>
  );
}
export default function HeroScene(){const host=useRef(null),engine=useRef(null);const [activated,setActivated]=useState(false);const [ready,setReady]=useState(false),[paused,setPaused]=useState(true),[error,setError]=useState('');useEffect(()=>{if(!activated)return;let disposed=false,instance;const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;const observer=new IntersectionObserver(async entries=>{const visible=entries[0].isIntersecting;if(instance){instance.visible(visible);return;}if(!visible||disposed)return;observer.unobserve(host.current);try{const {createHero}=await import('./hero-engine.js');if(disposed)return;instance=createHero(host.current,{paused:reduced,onError:()=>{setReady(false);setError('3D preview unavailable. You can still explore every tool.');}});engine.current=instance;setReady(true);setPaused(reduced);observer.observe(host.current);}catch{setError('3D preview unavailable. You can still explore every tool.');}}, {threshold:0.05});observer.observe(host.current);return()=>{disposed=true;observer.disconnect();instance?.dispose();};},[activated]);return <div className="hero-scene"><div className="scene-label"><span>THE INTERACTIVE CANVAS</span><span>WEBGL / LOCAL</span></div><div className="scene-stage" role="group" ref={host} aria-label="Abstract 3D knot preview. Drag to rotate; scroll to zoom.">{!ready&&<HeroArtwork/>}{!activated&&<button className="button activate-scene" onClick={()=>setActivated(true)}>Explore in 3D</button>}</div><div className="scene-controls"><p>{error||'Drag to rotate · Scroll to zoom'}</p><div><button disabled={!ready} aria-pressed={paused} onClick={()=>{engine.current?.pause(!paused);setPaused(!paused);}}>{paused?'Play':'Pause'}</button><button disabled={!ready} onClick={()=>engine.current?.reset()}>Reset view</button></div></div></div>}
