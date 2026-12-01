'use client';
import dynamic from 'next/dynamic';
import './stl/stl.css';
const Viewer=dynamic(()=>import('./stl/Viewer.tsx'),{ssr:false,loading:()=> <div className="sv-loading" role="status">Preparing your local STL workspace…</div>});
export default function STLViewer(){return <Viewer/>;}
