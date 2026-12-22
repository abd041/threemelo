export const metadata = {
  title: 'Page Not Found',
  description: 'The requested page could not be found on ThreeMelo. Browse all 30 free browser-based 3D tools.',
  robots: {index: false, follow: true},
};

export default function NotFound() {
  return (
    <section className="wrap prose" aria-labelledby="not-found-title">
      <span className="eyebrow">HTTP 404</span>
      <h1 id="not-found-title">Page not found</h1>
      <p>The URL you requested does not exist on ThreeMelo or may have moved.</p>
      <div className="tm-actions">
        <a className="button tm-primary" href="/tools/">Explore all 30 tools</a>
        <a className="tm-outline" href="/">Return to homepage</a>
        <a className="tm-outline" href="/3d-model-viewer/">Open 3D Model Viewer</a>
      </div>
      <p>Looking for a specific format or utility? Press <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd> to search, or visit <a href="/contact/">Contact</a> to report a broken link.</p>
    </section>
  );
}
