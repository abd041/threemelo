import localFont from 'next/font/local';
import RelatedTools from '../../components/RelatedTools.jsx';
import {ToolActions} from '../../components/ToolLibrary.jsx';
import {pageMetadata} from '../../lib/seo.mjs';
import LithophaneEditor from '../../components/LithophaneEditor.jsx';
import Content from '../../components/lithophane/Content.jsx';
import {LITHOPHANE_FAQS} from '../../lib/lithophane/content.mjs';
import './lithophane.css';
const bodyFont=localFont({src:'../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',weight:'100 900',display:'optional',variable:'--lm-body-font'});
const headingFont=localFont({src:'../../node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2',weight:'300 700',display:'optional',variable:'--lm-heading-font'});
const title='Lithophane Maker – Free Photo to STL Generator | ThreeMelo';
const description='Turn any photo into a 3D printable lithophane. Customize shape, size and thickness, preview in 3D and download STL for free. No server uploads.';
const url='https://threemelo.com/lithophane-maker/';
export const metadata=pageMetadata('/lithophane-maker/',{title:{absolute:title},description:description,alternates:{canonical:'/lithophane-maker/'},openGraph:{title,description,type:'website'},twitter:{card:'summary_large_image',title,description,images:['/social/lithophane-maker.png']}});
const structured={'@context':'https://schema.org','@graph':[
 {'@type':'WebPage','@id':url+'#page',url,name:title,description,mainEntity:{'@id':url+'#app'},breadcrumb:{'@id':url+'#breadcrumb'}},
 {'@type':'WebApplication','@id':url+'#app',name:'ThreeMelo Lithophane Maker',url,description,applicationCategory:'DesignApplication',operatingSystem:'Any',browserRequirements:'JavaScript and Web Workers; WebGL for 3D preview',isAccessibleForFree:true,offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},featureList:['Local photo processing','Six lithophane shapes','Non-destructive image adjustments and crop','Binary and ASCII STL export','Mesh validation and illuminated preview']},
 {'@type':'BreadcrumbList','@id':url+'#breadcrumb',itemListElement:[['Home','https://threemelo.com/'],['3D printing','https://threemelo.com/tools/#3d-printing'],['Lithophane Maker',url]].map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))},
 {'@type':'FAQPage',mainEntity:LITHOPHANE_FAQS.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))},
]};
export default function Page(){return <div className={`wrap lm-page ${bodyFont.variable} ${headingFont.variable}`}><div className="crumb"><a href="/">Home</a> / <a href="/tools/">Tools</a> / <a href="/tools/#3d-printing">3D printing</a> / Lithophane Maker</div><header className="lm-hero"><h1>Free Online Lithophane Maker</h1><p className="intro">Turn your favorite photos into beautiful 3D printable lithophanes. Customize the shape, dimensions, thickness and image settings, preview the illuminated result, and download your STL file directly from your browser.</p><div className="lm-trust"><span>Free STL downloads</span><span>Photos stay private</span><span>No registration</span><span>Works in your browser</span></div></header><LithophaneEditor/><ToolActions slug="lithophane-maker"/><Content/><RelatedTools slug="lithophane-maker"/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structured)}}/></div>;}
