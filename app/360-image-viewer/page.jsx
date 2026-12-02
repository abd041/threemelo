import {ToolContext} from '../../components/RelatedTools.jsx';
import {pageMetadata} from '../../lib/seo.mjs';
import Viewer from '../../components/PanoramaViewer.jsx';
import {SUPPORT_EMAIL} from '../../lib/site.mjs';
import {faqs} from '../../lib/panorama/content.mjs';
import './panorama.css';
const title = '360° Image Viewer – Free Online Panorama Viewer | ThreeMelo';
const description = 'View 360° photos and equirectangular panoramas online. Rotate, zoom, switch projections and capture screenshots privately in your browser.';
const url = 'https://threemelo.com/360-image-viewer/';
const social = 'https://threemelo.com/social/360-image-viewer.png';
export const metadata = pageMetadata('/360-image-viewer/', {
  title: {absolute: title}, description: description,
  alternates: {canonical:'/360-image-viewer/'},
  openGraph: {title, description, images: [{url: social, width: 1200, height: 630, alt: 'ThreeMelo 360° Image and Panorama Viewer'}]},
  twitter: {card: 'summary_large_image', title, description, images: [social]},
});
const application = {'@context': 'https://schema.org', '@type': 'WebApplication', '@id': `${url}#application`, name: 'ThreeMelo 360° Image Viewer', description, url, applicationCategory: 'MultimediaApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript, WebGL 2 and browser image decoding.', isAccessibleForFree: true, offers: {'@type': 'Offer', price: '0', priceCurrency: 'USD'}, publisher: {'@id': 'https://threemelo.com/#organization'}};
const related = [
  ['3d-model-viewer', '◇', '3D Model Viewer', 'Inspect a three-dimensional model from different angles instead of viewing a spherical photograph.'],
  ['3d-room-planner', '▦', '3D Room Planner', 'Arrange furniture and plan an interior before photographing the finished space.'],
  ['3d-floor-plan-generator', '▤', '3D Floor Plan Generator', 'Draw a floor plan and visualize its rooms in three dimensions.'],
  ['glb-viewer', '⬡', 'GLB Viewer', 'Open a binary glTF model to inspect its geometry and materials.'],
  ['obj-viewer', '△', 'OBJ Viewer', 'Preview OBJ geometry with local companion materials and textures.'],
];
export default function Page() {
  return <div className="wrap toolpage pano-page">
    <nav className="crumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/tools/#3d-viewers">3D viewers</a> / <span aria-current="page">360° Image Viewer</span></nav>
    <h1>Free Online 360° Image &amp; Panorama Viewer</h1>
    <p className="intro pano-intro">View and explore 360° photos, spherical images and equirectangular panoramas directly in your browser. Rotate, zoom, switch projections and capture screenshots without uploading your images.</p>
    <div className="pano-badges"><span>Images stay on your device</span><span>Free · No sign-up</span><span>Mouse, touch &amp; keyboard</span></div>
    <ToolContext slug="360-image-viewer"/>
    <h2 className="pano-title">Interactive 360° Panorama Viewer</h2>
    <Viewer/>
    <article className="pano-content">
      <h2>How to View 360° Photos Online</h2>
      <ol><li>Select a stitched JPEG, PNG or WebP panorama, or try one of the sample environments.</li><li>Drag the scene horizontally or vertically to explore. On a phone, move one finger across the canvas.</li><li>Scroll, pinch or use the zoom buttons to adjust the field of view. Advanced settings provide precise yaw and pitch controls.</li><li>Choose Perspective, Fisheye or Little planet. Reset view restores sensible settings for that projection.</li><li>Capture the current view as PNG or JPEG. Choose the viewport size, a preset or custom dimensions supported by your device.</li></ol>
      <h2>What Is a 360° Image Viewer?</h2>
      <p>A 360 image viewer maps a flat panoramic photograph onto viewing directions around a virtual camera. Instead of seeing the whole image flattened across a rectangle, you explore a window into the scene. A full photosphere includes the sky above and the ground below, as well as everything around the horizon.</p>
      <p>This online panorama viewer displays one image at a time. It does not stitch camera images, host virtual tours or create missing surroundings. If your subject is a mesh rather than a photograph, use the <a href="/3d-model-viewer/">3D Model Viewer</a> to inspect its geometry.</p>
      <h2>Supported Image Formats and Panorama Requirements</h2>
      <table><caption>Local image compatibility</caption><thead><tr><th scope="col">Format</th><th scope="col">Best suited to</th><th scope="col">Requirements</th></tr></thead><tbody><tr><th scope="row">JPG / JPEG</th><td>Camera panoramas and compact photos</td><td>Stitched image, up to 50 MB</td></tr><tr><th scope="row">PNG</th><td>Lossless renders and screenshots</td><td>Up to 50 MB; transparency is not a panorama background</td></tr><tr><th scope="row">WebP</th><td>Compressed panoramic images</td><td>Browser-decodable still image, up to 50 MB</td></tr></tbody></table>
      <p>All inputs must stay within 64 megapixels. RAW, HDR, EXR, HEIC, video and proprietary camera files need conversion in another application first. Renaming an extension does not convert a file: the viewer checks its contents before decoding.</p>
      <h2>Understanding 360° Panorama Projections</h2>
      <h3>Perspective Projection</h3><p>Perspective gives a familiar camera-like view. A moderate field of view helps assess straight lines in rooms and buildings. Wider settings show more of the scene but stretch objects near the edges; this is a property of perspective projection.</p>
      <h3>Fisheye Projection</h3><p>The fisheye panorama viewer uses an equidistant mapping: distance from the center corresponds to viewing angle. It reveals more surroundings with curved edges. At very wide settings, areas beyond the sphere’s available viewing angles are left blank.</p>
      <h3>Little Planet Projection</h3><p>The little planet viewer uses stereographic projection aimed toward the ground. Landscapes with a clear horizon often form a circular world. Change pitch and field of view to compose the result. Switching projections changes the view, not the original file.</p>
      <h2>What Is a 2:1 Equirectangular Image?</h2>
      <p>A full equirectangular image covers 360 degrees horizontally and 180 degrees vertically, so its width is twice its height. Common sizes include 2048 × 1024, 4096 × 2048 and 8192 × 4096. More pixels can reveal finer detail, but decoding and storing them consumes more browser and GPU memory.</p>
      <p>Non-standard ratios remain viewable with a warning. When supported GPano/XMP crop dimensions are present, the viewer places the cropped image within the full sphere and leaves missing areas blank. It reads initial heading and pitch when available. Other metadata conventions and arbitrary camera orientation tags are not a substitute for a correctly stitched panorama.</p>
      <h2>Who Can Use This 360° Image Viewer?</h2>
      <p>Photographers and travel creators can inspect a stitched scene before sharing it. Real estate professionals, architects and interior designers can check rooms and viewpoints. For planning an interior before capturing panoramic photographs, explore the <a href="/3d-room-planner/">3D Room Planner</a>, or draw a layout with the <a href="/3d-floor-plan-generator/">3D Floor Plan Generator</a>.</p>
      <p>3D artists can review equirectangular renders, while virtual tour creators can inspect source photographs before importing them into dedicated authoring software. Students and educators can explore spatial photography using the samples without creating an account.</p>
      <h2>Troubleshooting 360° Panorama Images</h2>
      <p><strong>Distorted or upside-down views:</strong> confirm that the source is a stitched spherical panorama. Try Perspective and Reset view. If the original was exported upside down, correct its orientation in an image editor and reopen it. A regular landscape photo cannot fill in an unseen sphere.</p>
      <p><strong>Blurry or very large images:</strong> check Image information for the original and rendered dimensions. The viewer downscales textures to fit a conservative device budget. Strong zoom can expose the source’s pixel limits; a larger screenshot cannot recover absent detail.</p>
      <p><strong>Unsupported files or graphics errors:</strong> export a fresh JPEG, PNG or WebP. If WebGL cannot start or loses its context, close other graphics-heavy tabs, enable hardware acceleration or try another browser. The workspace provides a restart action after context loss.</p>
      <p><strong>Motion or fullscreen unavailable:</strong> these features depend on browser capabilities and permission. Motion starts only after your action. If permission is denied, touch dragging and keyboard controls remain available. Rotate your phone for a wider view when native fullscreen is unavailable.</p>
      <h2>Private, Browser-Based Image Processing</h2>
      <p>Your selected file is read, decoded and rendered locally in browser memory. The viewer does not upload the image, its filename or embedded metadata, and does not save images between visits. Remove an image or close the page to release its resources. Downloaded screenshots are saved through your browser.</p>
      <p>Samples are downloaded from this site when selected. The rest of the website retains its existing consent-controlled analytics. Screenshot analytics use a generic tool and format event, without your image contents or filename. No live advertisements are added to this workspace.</p>
      <h2>Frequently Asked Questions</h2>
      {faqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
      <p>For help or feedback, use the <a href="/contact/">contact page</a> or email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
    </article>
    <section className="related-tools" aria-labelledby="pano-related-title"><h2 id="pano-related-title">Explore Related 3D Tools</h2><p>Choose the workspace that fits your next step. Files are not transferred automatically.</p><div className="related-grid">{related.map(([slug, icon, name, text]) => <a href={`/${slug}/`} key={slug}><span className="pano-related-icon" aria-hidden="true">{icon}</span><strong>{name}</strong><span>{text}</span></a>)}</div></section>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(application)}}/>
  </div>;
}
