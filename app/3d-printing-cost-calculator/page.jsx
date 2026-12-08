import RelatedTools, {ToolContext} from '../../components/RelatedTools.jsx';
import {pageMetadata} from '../../lib/seo.mjs';
import Studio from '../../components/print-cost/Studio.tsx';
import Guide, {faqs} from '../../components/print-cost/Guide.tsx';
import './cost.css';
const title='Free 3D Printing Cost Calculator & Price Estimator';
const description='Calculate 3D printing costs for filament, electricity, printer wear and labor. Estimate selling prices, profit margins and batch costs for free.';
export const metadata=pageMetadata('/3d-printing-cost-calculator/',{title,description:description,alternates:{canonical:'/3d-printing-cost-calculator/'},openGraph:{title,description},twitter:{card:'summary_large_image',title,description,images:['/social/3d-printing-cost-calculator.png']}});
const schema={'@context':'https://schema.org','@graph':[
  {'@type':'WebApplication','@id':'https://threemelo.com/3d-printing-cost-calculator/#application',name:'ThreeMelo 3D Printing Cost Calculator',description,url:'https://threemelo.com/3d-printing-cost-calculator/',applicationCategory:'UtilitiesApplication',operatingSystem:'Any',browserRequirements:'JavaScript enabled; modern browser with Web Workers for file import',offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},featureList:['Quick and advanced FDM cost estimates','Multi-material and batch pricing','Markup, margin and selling fees','Local STL and plain-text G-code import','CSV and PDF quotations','Local saved calculations and printer profiles']},
  {'@type':'FAQPage',mainEntity:faqs.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))},
]};
export default function Page(){return <div className="wrap toolpage pc-page">
  <div className="crumb"><a href="/">Home</a> / <a href="/tools/">Tools</a> / 3D Printing Cost Calculator</div>
  <h1>3D Printing Cost Calculator</h1><ToolContext slug="3d-printing-cost-calculator"/>
  <p className="intro">Calculate the cost of your 3D prints, from filament and electricity to printer wear and labor. Estimate selling prices, profit margins and batch costs with a free, private workspace.</p>
  <ul className="pc-trust"><li>Free to use</li><li>No registration</li><li>Runs in your browser</li><li>Private file processing</li></ul>
  <Studio/><Guide/><RelatedTools slug="3d-printing-cost-calculator" showIcons/>
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/>
</div>}
