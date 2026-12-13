'use client';
import {useEffect,useRef,useState} from 'react';
import type StudioComponent from './Studio.tsx';

/** Keep the document fast; load the creative workspace on an explicit edit action. */
export default function Launch(){
 const [Studio,setStudio]=useState<typeof StudioComponent|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState(''),[initialExample,setInitialExample]=useState(0),pending=useRef(false);
 async function activate(index=0){if(Studio)return;setInitialExample(index);if(pending.current)return;pending.current=true;setLoading(true);setError('');try{const module=await import('./Studio.tsx');setStudio(()=>module.default);}catch{setError('The workspace could not load. Check your connection and try again.');}finally{pending.current=false;setLoading(false);}}
 useEffect(()=>{const example=(event:Event)=>{const index=(event as CustomEvent<number>).detail;if(!Studio&&Number.isInteger(index)&&index>=0&&index<12){void activate(index);document.getElementById('box-studio')?.scrollIntoView({behavior:'instant'});}};window.addEventListener('box-example',example);return()=>window.removeEventListener('box-example',example);});
 if(Studio)return <Studio autoStart initialExample={initialExample}/>;
 return <section id="box-studio" className="bx-studio bx-launch" aria-label="Packaging mockup studio"><div className="bx-top"><strong>Packaging studio</strong><span className="bx-note">23 presets · Six-face artwork · Portable projects</span></div><div className="bx-stage bx-launch-stage"><div className="bx-poster"><img src="/box/examples/0.webp" width="720" height="720" alt="Original Still skincare packaging rendered in ThreeMelo" fetchPriority="high"/><div><button className="bx-primary" disabled={loading} onClick={()=>activate()}>{loading?'Opening workspace…':'Start 3D preview'}</button><p>Upload artwork, customize your package, and export.</p></div></div></div>{error&&<p className="bx-status" role="alert">{error}</p>}<div className="bx-bottom"><p className="bx-note">Everything is processed on your device. No signup or watermark.</p></div></section>;
}
