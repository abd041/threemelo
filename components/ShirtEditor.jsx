'use client';
import dynamic from 'next/dynamic';
import './shirt/shirt.css';
const Editor=dynamic(()=>import('./shirt/Editor'),{ssr:false,loading:()=> <section aria-label="Loading T-shirt editor" style={{minHeight:720,border:'1px solid var(--border)',borderRadius:16,padding:24,margin:'26px 0'}}><p role="status">Loading your apparel studio…</p><p>Artwork processing and 3D rendering happen locally in your browser.</p></section>});
export default function ShirtEditor(){return <Editor/>;}
