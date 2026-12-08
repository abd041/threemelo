# Printing cost calculator baseline

Audit date: 2026-12-07. Working tree was clean. Existing static Next.js 15 / React 19 application uses TypeScript for newer tools, scoped CSS and shared CSS design tokens (no Tailwind dependency is installed). Preserve these conventions, the registry, consent system and canonical `/3d-printing-cost-calculator/`.

Existing functionality: seven currencies with no conversion; grams, price/kg, decimal hours, average watts, electricity rate, purchase price/lifespan, active labor, extras, additional material percent, markup, quantity; live category bars; binary/ASCII STL processing in a worker with units and solid fraction; CSV; reset. Legacy pure functions remain for STL Volume Calculator and existing consumers/tests.

Gaps: one large form; no margin/fees/tax/failure model; quantity simply multiplies every expense; no batch scopes; no saved profiles/projects; five unreferenced densities; no G-code or quotation export; unrestricted numeric upper bound; verbose live region; limited educational content. The old STL solid-fraction option is an assumption, not a slicer estimate, and must retain that distinction.

SEO: existing metadata helper provides canonical, robots and Open Graph. Registry includes this route in sitemap. ToolContext provides BreadcrumbList and favorites. Existing page provides WebApplication but not FAQPage. Related links already exist from STL volume, G-code, model conversion and several generators; avoid duplicating them.

Baseline production build passed (`.audit/print-cost-baseline-build.log`). Existing unit tests are retained. Comparable Lighthouse runs and screenshots are recorded under `.audit/print-cost/`. The public URL could not be fetched through the browsing tool; HTTP and metadata verification will use the local production export. Field Core Web Vitals are unavailable.
