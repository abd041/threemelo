import RelatedTools, {ToolContext} from '../../components/RelatedTools.jsx';
import {pageMetadata} from '../../lib/seo.mjs';
import BoxEditor from '../../components/BoxEditor.jsx';
import Content, {faqs} from '../../components/box/Content.tsx';
import {examples} from '../../lib/box/config.ts';
import '../../components/box/studio.css';
const url='https://threemelo.com/box-mockup-generator/';
const title='Free 3D Box Mockup Generator – Packaging Studio';
const description='Create free 3D packaging mockups with six-face artwork editing, custom box sizes, realistic materials, transparent images and portable projects. No signup or watermark.';
export const metadata=pageMetadata('/box-mockup-generator/',{title:{absolute:title},description,alternates:{canonical:'/box-mockup-generator/'},openGraph:{title,description,type:'website'},twitter:{card:'summary_large_image',title,description,images:['/social/box-mockup-generator.png']}});
const schema={'@context':'https://schema.org','@graph':[
 {'@type':'WebPage','@id':url+'#page',url,name:title,description,mainEntity:{'@id':url+'#app'}},
 {'@type':'WebApplication','@id':url+'#app',name:'ThreeMelo Box Mockup Generator',url,description,applicationCategory:'DesignApplication',operatingSystem:'Any',browserRequirements:'JavaScript, Canvas and WebGL 2 for 3D rendering.',isAccessibleForFree:true,offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},featureList:['Six-face artwork editing','Custom physical dimensions','PNG, JPEG and WebP image exports','GLB model export','Local and portable projects','Multiple-angle ZIP export']},
 {'@type':'FAQPage','@id':url+'#faq',mainEntity:faqs.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))},
 ...examples.map((e,i)=>({'@type':'ImageObject','@id':url+'#example-'+i,contentUrl:'https://threemelo.com/box/examples/'+i+'.webp',name:e[1],description:e[4],width:720,height:720,creator:{'@type':'Organization',name:'ThreeMelo'}}))
]};
export default function Page(){return <div className="wrap toolpage bx-page"><nav className="crumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/tools/">Tools</a> / <span aria-current="page">Box Mockup</span></nav><h1>Free 3D Box Mockup Generator</h1><p className="intro">From flat artwork to a finished presentation. Design every face, shape the package, and find your light — all in your browser.</p><div className="bx-trust"><span>Free to use</span><span>No signup</span><span>No watermark</span><span>Private local artwork</span></div><BoxEditor/><ToolContext slug="box-mockup-generator"/><Content/><RelatedTools slug="box-mockup-generator" showIcons/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/></div>}
