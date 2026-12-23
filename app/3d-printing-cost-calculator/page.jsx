import RelatedTools, { ToolContext } from '../../components/RelatedTools.jsx';
import { pageMetadata } from '../../lib/seo.mjs';
import Studio from '../../components/print-cost/Studio.tsx';
import Guide, { faqs } from '../../components/print-cost/Guide.tsx';
import './cost.css';

const title = '3D Print Cost Calculator – Free Printing Price Estimator';
const description = 'Free 3D print cost calculator for FDM filament and SLA/MSLA resin. Import G-code, BGCODE, sliced 3MF or STL files, model marketplace fees, and export PDF quotes.';

export const metadata = pageMetadata('/3d-printing-cost-calculator/', {
  title,
  description: description,
  alternates: { canonical:'/3d-printing-cost-calculator/' },
  openGraph: { title, description },
  twitter: { card: 'summary_large_image', title, description, images: ['/social/3d-printing-cost-calculator.png'] },
});

const schema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      '@id': 'https://threemelo.com/3d-printing-cost-calculator/#application',
      name: 'ThreeMelo 3D Printing Cost Calculator',
      description,
      url: 'https://threemelo.com/3d-printing-cost-calculator/',
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any',
      isAccessibleForFree: true,
      publisher: { '@id': 'https://threemelo.com/#organization' },
      browserRequirements: 'JavaScript enabled; modern browser with Web Workers for local file import',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      featureList: [
        'Quick Estimate and Business Pricing workflows for FDM filament and SLA/MSLA resin',
        'Multi-material filament costing, purge towers and batch plate scaling',
        'Resin wash, UV cure, IPA solvent, release film (FEP) and LCD screen wear',
        'Conventional markup, fee-adjusted markup, target net margin and break-even pricing',
        'Independent marketplace and payment fee bases (pre-tax, shipping-inclusive, tax-inclusive gross)',
        'Local Web Worker import for G-code, Prusa BGCODE v1, sliced 3MF (multi-plate) and STL meshes',
        'Selectable-text PDF cost reports, customer quotations, formula-safe CSV and non-PII share links',
      ],
    },
    {
      '@type': 'FAQPage',
      mainEntity: faqs.map(([name, text]) => ({
        '@type': 'Question',
        name,
        acceptedAnswer: { '@type': 'Answer', text },
      })),
    },
  ],
};

export default function Page() {
  return (
    <div className="wrap toolpage pc-page">
      <div className="crumb">
        <a href="/">Home</a> / <a href="/tools/">Tools</a> / 3D Printing Cost Calculator
      </div>
      <h1>3D Printing Cost Calculator</h1>
      <ToolContext slug="3d-printing-cost-calculator" />
      <p className="intro">
        Calculate the true cost of FDM filament and SLA/MSLA resin 3D prints — including material, electricity,
        printer depreciation, wash &amp; cure wear, labor, failed prints, and marketplace fees. Import sliced{' '}
        <strong>G-code</strong>, <strong>BGCODE</strong>, <strong>3MF</strong>, or <strong>STL</strong> files
        privately in your browser and export clean PDF quotations.
      </p>
      <ul className="pc-trust">
        <li>Free &amp; no signup</li>
        <li>FDM &amp; Resin support</li>
        <li>100% local file parsing</li>
        <li>Export CSV &amp; PDF quotes</li>
      </ul>
      <Studio />
      <Guide />
      <RelatedTools slug="3d-printing-cost-calculator" showIcons />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
    </div>
  );
}
