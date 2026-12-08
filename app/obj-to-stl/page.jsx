import {ToolContext} from '../../components/RelatedTools.jsx';
import {pageMetadata} from '../../lib/seo.mjs';
import OBJConverter from '../../components/OBJConverter.jsx';
import Content, {faqs} from '../../components/obj/Content.jsx';
import '../../components/obj/converter.css';
const title='OBJ to STL Converter – Free Online | ThreeMelo';
const description='Convert OBJ to STL online for free. Preview your 3D model and export binary or ASCII STL files directly in your browser. No uploads required.';
export const metadata=pageMetadata('/obj-to-stl/', {title:{absolute:title},description:description,alternates:{canonical:'/obj-to-stl/'},openGraph:{title,description},twitter:{card:'summary_large_image',title,description,images:['/social/obj-to-stl.png']}});
const url='https://threemelo.com/obj-to-stl/';
const schema={'@context':'https://schema.org','@graph':[
  {'@type':'WebApplication','@id':url+'#app',name:'ThreeMelo OBJ to STL Converter',description,url,applicationCategory:'DesignApplication',operatingSystem:'Any',browserRequirements:'JavaScript and Web Workers. Optional WebGL preview.',offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},publisher:{'@id':'https://threemelo.com/#organization'}},
  {'@type':'WebPage','@id':url+'#page',url,name:title,description,mainEntity:{'@id':url+'#app'}},
  {'@type':'FAQPage','@id':url+'#faq',mainEntity:faqs.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))},
]};
export default function Page(){return <div className="wrap toolpage oc-page">
  <nav className="crumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/tools/">Tools</a> / OBJ to STL</nav>
  <h1>Free Online OBJ to STL Converter</h1><ToolContext slug="obj-to-stl"/>
  <p className="intro">Inspect your geometry. Set your scale. Export binary or ASCII STL — all on your device.</p>
  <OBJConverter/><Content/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema)}}/>
</div>;}
