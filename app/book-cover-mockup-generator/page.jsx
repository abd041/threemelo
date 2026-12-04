import RelatedTools, {ToolContext} from '../../components/RelatedTools.jsx';
import {pageMetadata} from '../../lib/seo.mjs';
import BookEditor from '../../components/BookEditor.jsx';
import Content, {faqs} from '../../components/book/Content.tsx';
import '../../components/book/studio.css';
const url='https://threemelo.com/book-cover-mockup-generator/';
const title='Free 3D Book Cover Mockup Generator – No Watermark';
const description='Create realistic 3D book cover mockups online for free. Customize hardcover, paperback and ebook mockups and download high-resolution PNG images.';
export const metadata=pageMetadata('/book-cover-mockup-generator/',{title:{absolute:title},description:description,alternates:{canonical:'/book-cover-mockup-generator/'},openGraph:{title,description,type:'website'},twitter:{card:'summary_large_image',title,description,images:['/social/book-cover-mockup-generator.png']}});
const schema={'@context':'https://schema.org','@graph':[
 {'@type':'WebPage','@id':url+'#page',url,name:title,description,mainEntity:{'@id':url+'#app'}},
 {'@type':'WebApplication','@id':url+'#app',name:'ThreeMelo Book Cover Mockup Generator',url,description,applicationCategory:'DesignApplication',operatingSystem:'Any',browserRequirements:'JavaScript and WebGL 2 for 3D rendering; a current browser with Canvas support.',isAccessibleForFree:true,offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},featureList:['Hardcover and paperback mockups','Tablet and smartphone ebook mockups','Local artwork and full-wrap import','PNG and JPEG image export','Transparent PNG backgrounds','Local project settings']},
 {'@type':'FAQPage','@id':url+'#faq',mainEntity:faqs.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}
]};
export default function Page(){return <div className="wrap toolpage bk-page"><nav className="crumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/tools/#product-mockups">Product mockups</a> / <span aria-current="page">Book Cover Mockup</span></nav><h1>Free 3D Book Cover Mockup Generator</h1><p className="intro">Create hardcover, paperback and ebook mockups. Style your scene, then download it. Your artwork stays private.</p><ul className="bk-trust"><li>Free to use</li><li>No signup</li><li>No watermark</li><li>Private browser processing</li><li>High-resolution export</li></ul><BookEditor/><div className="bk-context"><ToolContext slug="book-cover-mockup-generator"/></div><Content/><RelatedTools slug="book-cover-mockup-generator" showIcons/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/></div>}
