import Link from 'next/link';
import RelatedTools from '../../components/RelatedTools.jsx';
import {pageMetadata} from '../../lib/seo.mjs';
import GraphEditor from '../../components/GraphEditor.jsx';
import Gallery from '../../components/graph/Gallery.jsx';
import Content from '../../components/graph/Content.jsx';
import {GRAPH_FAQS} from '../../lib/graph/content.mjs';
import {ToolActions} from '../../components/ToolLibrary.jsx';
import './graph.css';
const title='3D Graphing Calculator – Free Online 3D Plotter';
const description='Plot 3D equations, functions and parametric surfaces online. Explore interactive XYZ graphs, customize your visualization and download high-quality images.';
const url='https://threemelo.com/3d-graphing-calculator/';
export const metadata=pageMetadata('/3d-graphing-calculator/',{title:{absolute:title},description:description,alternates:{canonical:'/3d-graphing-calculator/'},openGraph:{title,description,type:'website'},twitter:{card:'summary_large_image',title,description,images:['/social/3d-graphing-calculator.png']}});
const structured={'@context':'https://schema.org','@graph':[
  {'@type':'WebPage','@id':url+'#page',url,name:title,description,publisher:{'@id':'https://threemelo.com/#organization'},mainEntity:{'@id':url+'#app'},breadcrumb:{'@id':url+'#breadcrumb'}},
  {'@type':'WebApplication','@id':url+'#app',name:'ThreeMelo 3D Graphing Calculator',url,description,applicationCategory:'EducationalApplication',operatingSystem:'Any',browserRequirements:'JavaScript enabled; WebGL 2 for interactive 3D rendering',isAccessibleForFree:true,offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},featureList:['Explicit and parametric surfaces','Parametric curves and XYZ points','Numerical implicit surfaces','Multiple expressions and parameter sliders','PNG, OBJ, STL and GLB surface export','Browser-local computation and shareable workspaces']},
  {'@type':'BreadcrumbList','@id':url+'#breadcrumb',itemListElement:[['Home','https://threemelo.com/'],['Tools','https://threemelo.com/tools/'],['3D Graphing Calculator',url]].map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))},
  {'@type':'FAQPage','@id':url+'#faq',mainEntity:GRAPH_FAQS.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))},
]};
export default function Page(){return <div className="wrap toolpage graph-page"><nav className="crumb" aria-label="Breadcrumb"><Link href="/">Home</Link> / <Link href="/tools/">Tools</Link> / <span aria-current="page">3D Graphing Calculator</span></nav><h1>3D Graphing Calculator</h1><p className="intro">Plot mathematical functions and equations in three dimensions. Explore interactive surfaces, visualize XYZ coordinates, customize your graph and export high-quality images directly in your browser.</p><ul className="graph-trust"><li>Free to use</li><li>Interactive 3D visualization</li><li>Browser-based processing</li><li>No sign-up required</li></ul><ToolActions slug="3d-graphing-calculator"/><GraphEditor/><Gallery/><Content/><RelatedTools slug="3d-graphing-calculator"/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structured).replace(/</g,'\\u003c')}}/></div>;}
