import {pageMetadata} from '../../lib/seo.mjs';
import STLViewer from '../../components/STLViewer.jsx';
import {ToolActions} from '../../components/ToolLibrary.jsx';
import Content,{faqs} from '../../components/stl/Content.jsx';
const title='Free Online STL Viewer – Measure & Inspect 3D Models | ThreeMelo';
const description='Open binary and ASCII STL files locally. Measure dimensions, inspect mesh geometry and cross-sections, and export STL, OBJ, GLB or PNG. Free, no signup.';
const url='https://threemelo.com/stl-viewer/';
export const metadata=pageMetadata('/stl-viewer/',{title:{absolute:title},description:description,alternates:{canonical:'/stl-viewer/'},openGraph:{title,description,type:'website'},twitter:{card:'summary_large_image',title,description,images:['/social/stl-viewer.png']}});
const schema={'@context':'https://schema.org','@graph':[
 {'@type':'WebPage','@id':url+'#page',name:'Free Online STL Viewer',url,description,mainEntity:{'@id':url+'#app'},breadcrumb:{'@id':url+'#breadcrumb'}},
 {'@type':'WebApplication','@id':url+'#app',name:'ThreeMelo STL Viewer',url,description,applicationCategory:'DesignApplication',operatingSystem:'Web browser',browserRequirements:'WebGL for interactive 3D rendering',isAccessibleForFree:true,offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},publisher:{'@id':'https://threemelo.com/#organization'},featureList:['Binary and ASCII STL viewing','Point-to-point measurements','Explicit source and display units','Mesh diagnostics','Visual cross-sections','STL, OBJ, GLB and PNG exports']},
 {'@type':'BreadcrumbList','@id':url+'#breadcrumb',itemListElement:[['Home','https://threemelo.com/'],['Tools','https://threemelo.com/tools/'],['STL Viewer',url]].map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))},
 {'@type':'FAQPage',mainEntity:faqs.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}
]};
export default function Page(){return <div className="wrap toolpage stl-page"><nav className="crumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/tools/">Tools</a> / <span aria-current="page">STL Viewer</span></nav><header className="sv-hero"><h1>Free Online STL Viewer</h1><p className="intro">Open, rotate, measure and inspect STL files directly in your browser. Explore mesh geometry and cross-sections, then export your work without installing software.</p><div className="sv-trust"><span>Free · No registration</span><span>Local file processing</span><span>Binary & ASCII STL</span></div></header><STLViewer/><div className="sv-library"><ToolActions slug="stl-viewer"/></div><Content/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema)}}/></div>;}
