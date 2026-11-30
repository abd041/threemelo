import localFont from 'next/font/local';
import RelatedTools from '../../components/RelatedTools.jsx';
import {ToolActions} from '../../components/ToolLibrary.jsx';
import {pageMetadata} from '../../lib/seo.mjs';
import VaseEditor from '../../components/VaseEditor.jsx';
import Content from '../../components/vase/Content.jsx';
import Gallery from '../../components/vase/Gallery.jsx';
import {VASE_FAQS} from '../../lib/vase/content.mjs';
import './vase.css';
const bodyFont=localFont({src:'../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',weight:'100 900',display:'optional',variable:'--v-body-font'});
const headingFont=localFont({src:'../../node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2',weight:'300 700',display:'optional',variable:'--v-heading-font'});
const title='Free 3D Vase Generator – Custom STL Maker | ThreeMelo';
const description='Design custom 3D-printable vases online. Adjust shape, size, patterns and spiral twist, preview your model in 3D and download a free STL file.';
const url='https://threemelo.com/3d-vase-generator/';
export const metadata=pageMetadata('/3d-vase-generator/',{title:{absolute:title},description:description,alternates:{canonical:'/3d-vase-generator/'},openGraph:{title,description,type:'website'},twitter:{card:'summary_large_image',title,description,images:['/social/3d-vase-generator.png']}});
const structured={'@context':'https://schema.org','@graph':[
 {'@type':'WebPage','@id':url+'#page',url,name:title,description,mainEntity:{'@id':url+'#app'},breadcrumb:{'@id':url+'#breadcrumb'},publisher:{'@id':'https://threemelo.com/#organization'}},
 {'@type':'WebApplication','@id':url+'#app',name:'ThreeMelo 3D Vase Generator',url,description,applicationCategory:'DesignApplication',operatingSystem:'Any',browserRequirements:'JavaScript and Web Workers; WebGL for interactive preview',isAccessibleForFree:true,offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},featureList:['Parametric hollow vases and spiral envelopes','14 editable presets','Custom profile and surface patterns','STL, 3MF and OBJ mesh exports','Local projects and versioned share links']},
 {'@type':'BreadcrumbList','@id':url+'#breadcrumb',itemListElement:[['Home','https://threemelo.com/'],['3D Printing','https://threemelo.com/tools/#3d-printing'],['3D Vase Generator',url]].map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))},
 {'@type':'FAQPage','@id':url+'#faq',mainEntity:VASE_FAQS.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))},
]};
export default function Page(){return <div className={`wrap toolpage vase-page ${bodyFont.variable} ${headingFont.variable}`}><div className="v-heading-row"><nav className="crumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/tools/#3d-printing">3D Printing</a> / <span aria-current="page">3D Vase Generator</span></nav><ToolActions slug="3d-vase-generator"/></div><h1>Free Online 3D Vase Generator</h1><p className="intro">Design custom 3D-printable vases with adjustable shapes, dimensions, surface patterns and spiral twists. Preview your design in real time and download your model directly from your browser.</p><ul className="v-trust"><li>Free to use</li><li>No sign-up</li><li>Browser-local processing</li><li>STL & 3MF downloads</li><li>Fully customizable</li></ul><VaseEditor/><Gallery/><Content/><RelatedTools slug="3d-vase-generator"/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structured).replace(/</g,'\\u003c')}}/></div>;}
