'use client';
import dynamic from 'next/dynamic';
const Workspace = dynamic(() => import('./logo/Workspace.jsx'), {ssr: false, loading: () => <div className="lg-shell-loading" role="status">Loading your local logo studio…</div>});
export default function LogoEditor() { return <Workspace/>; }
