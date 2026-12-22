import RelatedTools, {ToolContext} from '../../components/RelatedTools.jsx';
import {pageMetadata} from '../../lib/seo.mjs';
import STLConverter from '../../components/STLConverter.jsx';
import Content from '../../components/stl-obj/Content.tsx';
import {SUPPORT_EMAIL} from '../../lib/site.mjs';
import './studio.css';
const title='STL to OBJ Converter – Free Online | ThreeMelo';
const description='Convert STL to OBJ privately in your browser. Inspect 3D models, batch convert, adjust units and normals, verify geometry and download OBJ files or a ZIP.';
export const metadata=pageMetadata('/stl-to-obj/',{title:{absolute:title},description:description,alternates:{canonical:'/stl-to-obj/'},openGraph:{title:'STL to OBJ Conversion Studio',description,url:'/stl-to-obj/',type:'website'},twitter:{card:'summary_large_image',title,description,images:['/social/stl-to-obj.png']}});
const schema={'@context':'https://schema.org','@graph':[{'@type':'WebApplication','@id':'https://threemelo.com/stl-to-obj/#application',name:'ThreeMelo STL to OBJ Converter',url:'https://threemelo.com/stl-to-obj/',description,applicationCategory:'DesignApplication',operatingSystem:'Any',browserRequirements:'JavaScript and Web Workers; WebGL for optional preview',isAccessibleForFree:true,publisher:{'@id':'https://threemelo.com/#organization'},offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}}]};
export default function Page(){return <div className="wrap toolpage so-page"><nav className="crumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/tools/#file-converters">File converters</a> / <span aria-current="page">STL to OBJ</span></nav><h1>Free online STL to OBJ converter</h1><ToolContext slug="stl-to-obj"/><p className="intro">Preview binary or ASCII STL files, check dimensions and download verified OBJ files individually or as a ZIP. Your models stay in this browser.</p><STLConverter/><Content/><RelatedTools slug="stl-to-obj" showIcons/><p>For technical support, visit the <a href="/contact/">contact page</a> or email <a href={'mailto:'+SUPPORT_EMAIL}>{SUPPORT_EMAIL}</a>.</p><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema)}}/></div>;}
