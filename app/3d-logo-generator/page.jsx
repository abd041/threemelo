import {ToolContext} from '../../components/RelatedTools.jsx';
import {pageMetadata, canonicalUrl} from '../../lib/seo.mjs';
import LogoEditor from '../../components/LogoEditor.jsx';
import Content from '../../components/logo/Content.jsx';
import './logo.css';
const title = 'Free 3D Logo Generator & Logo Maker | ThreeMelo';
const description = 'Create 3D logos online for free. Convert images, SVG files or text into 3D logos, customize materials and lighting, and export PNG, GLB or STL.';
export const metadata = pageMetadata('/3d-logo-generator/', {title: {absolute: title}, description: description, alternates: {canonical:'/3d-logo-generator/'}, openGraph: {title, description}, twitter: {card: 'summary_large_image', title, description, images: ['/social/3d-logo-generator.png']}});
const url = canonicalUrl('/3d-logo-generator/');
const schema = {'@context': 'https://schema.org', '@graph': [
  {'@type': 'WebPage', '@id': url + '#page', url, name: title, description, mainEntity: {'@id': url + '#app'}, publisher: {'@id': 'https://threemelo.com/#organization'}},
  {'@type': 'WebApplication', '@id': url + '#app', name: 'ThreeMelo 3D Logo Generator', url, description, applicationCategory: 'DesignApplication', operatingSystem: 'Any modern browser with WebGL', browserRequirements: 'Requires JavaScript and WebGL', isAccessibleForFree: true, offers: {'@type': 'Offer', price: '0', priceCurrency: 'USD'}, featureList: ['SVG extrusion', 'Local raster silhouette tracing', 'Text outline extrusion', 'Editable logo templates', 'Physical materials and studio lighting', 'PNG, JPG, WebP, GLB, glTF, OBJ and STL export', 'GIF animation export', 'Local project saving'], publisher: {'@id': 'https://threemelo.com/#organization'}}
]};
export default function Page() { return <div className="wrap toolpage lg-page"><nav className="crumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/tools/">Tools</a> / 3D Logo Generator</nav><h1>Free Online 3D Logo Generator</h1><p className="intro">Give your brand another dimension. Turn an image, SVG or text into a 3D logo, find your finish, and download it in your browser.</p><div className="lg-trust"><span>Free to use</span><span>No signup</span><span>Private and secure</span><span>Browser-based</span></div><LogoEditor/><ToolContext slug="3d-logo-generator"/><Content/><script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(schema)}}/></div>; }
