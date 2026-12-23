import { SUPPORT_EMAIL } from '../../lib/site.mjs';

export const faqs: [string, string][] = [
  [
    'How do I calculate the cost of a 3D print accurately?',
    'Multiply the slicer-reported filament grams (or resin mL) by your spool or bottle unit price, then add electricity (average printing watts ÷ 1,000 × hours × electricity rate). For selling prints, also include printer depreciation, maintenance or resin consumables (IPA, FEP film, LCD wear), active hands-on labor, an expected failure retry allowance, packaging, shipping, and exact marketplace and payment processing fees.',
  ],
  [
    'What is the difference between markup and profit margin when pricing 3D prints?',
    'Markup is profit expressed as a percentage of cost (for example, a $10 cost with 50% markup sells for $15). Profit margin is net profit divided by selling price ($5 ÷ $15 = 33.3% margin). Conventional markup ignores marketplace fees and can even cause a loss when fees exceed the markup, so Business Pricing also offers Fee-adjusted markup and Target net margin modes.',
  ],
  [
    'How much electricity does a 3D printer actually use per hour?',
    'Most desktop FDM printers average 65–130 W while printing PLA and 100–160 W for ABS/ASA — much lower than their 240–350 W power supply rating, which is peak draw during initial bed warm-up. Desktop MSLA resin printers typically average 45–75 W during UV exposure, plus separate wash-and-cure station power.',
  ],
  [
    'Why does an STL file not give the exact filament weight of a 3D print?',
    'An STL file stores only outer surface triangles and contains no slicer settings, wall counts, infill percentage, supports, or purge towers. Multiplying enclosed STL volume by plastic density gives a 100% solid mass that can overestimate a hollow 15%-infill print by 3× to 5×. Use a sliced G-code, BGCODE, or sliced .gcode.3mf file whenever exact material weight and print time matter.',
  ],
  [
    'Which slicer file formats can I import locally into this calculator?',
    'You can import plain-text .gcode / .gco / .g files (PrusaSlicer, OrcaSlicer, Bambu Studio, Cura), tested Prusa binary .bgcode (libbgcode v1 None/Deflate INI metadata with CRC32 verification), tested sliced .3mf / .gcode.3mf variants (slice_info.config and embedded plate_*.gcode), and closed .stl meshes. Geometry-only (unsliced) 3MF archives and unsupported variants fail gracefully so you can enter slicer values manually. All files stay on your device.',
  ],
  [
    'How should I calculate failed 3D prints in my pricing?',
    'Use the expected retry model rather than a flat percentage surcharge. If 10% of prints fail (f = 0.10) at full loss, you need 1 ÷ (1 − 0.10) = 1.1111 attempts per good part (+11.11% repeatable cost). If failures are typically caught halfway through (50% completion), expected extra cost is (0.50 × 0.10) ÷ (1 − 0.10) = +5.56%. Shared design time, packaging, and shipping are never repeated on failed prints.',
  ],
  [
    'Do Etsy, Shopify, eBay, and Stripe charge percentage fees on sales tax and shipping?',
    'Fee bases vary by platform and region. In the US (checked December 2026), Etsy charges its 6.5% transaction fee on item price plus buyer-paid shipping (excluding US sales tax) plus $0.20 per item listed/sold, while Etsy Payments charges 3% + $0.25 per order on the gross checkout total including sales tax. eBay charges its final value percentage on the gross total (item + shipping + tax). Stripe and Shopify Payments apply card processing fees to the gross checkout amount.',
  ],
  [
    'How do I calculate SLA / MSLA resin 3D printing costs without missing hidden consumables?',
    'Switch the top toggle to Resin (SLA / MSLA). Enter model resin volume and support/drain waste in mL from Lychee, Chitubox, or PrusaSlicer, your bottle price and volume, then open Business Pricing to account for IPA cleaning solvent, wash & cure station power, FEP/ACF release film cost per plate, monochrome LCD screen hourly wear, and disposable gloves or filters.',
  ],
  [
    'Does changing the display currency convert prices using exchange rates?',
    'No. Currency selection changes formatting symbols and decimal conventions (such as 0 decimals for JPY and 3 for KWD) without performing foreign exchange conversion. Enter all spool prices, electricity rates, and fees in your chosen local currency.',
  ],
  [
    'Are my files, prices, or customer quotation details uploaded to a server?',
    'No. Calculations, local file parsing (via Web Workers), CSV exports, and PDF generation run entirely inside your browser. Saved calculations and printer profiles stay in localStorage; customer names and quotation notes are never written to localStorage or included in non-PII shareable links.',
  ],
];

export default function Guide() {
  return (
    <article className="pc-guide">
      <h2>How to Calculate 3D Printing Cost and Price Prints Accurately</h2>
      <p>
        A reliable 3D printing cost estimate starts with <strong>direct material and electricity cost</strong> and,
        for makers selling prints, adds <strong>machine depreciation, consumables, hands-on labor, failed-print
        retries, packaging, shipping, and platform fees</strong>. Use <strong>Quick Estimate</strong> for fast
        hobby checks, switch to <strong>Business Pricing</strong> for profitable quotes, or drop a sliced file in{' '}
        <strong>Import Print File</strong> to pull verified duration and multi-material gram totals automatically.
      </p>

      <h3>Step-by-step: How to use the calculator</h3>
      <ol>
        <li>
          <strong>Choose your process:</strong> Select <em>Filament (FDM / FFF)</em> for spool-based printers or{' '}
          <em>Resin (SLA / MSLA)</em> for photopolymer vat printers.
        </li>
        <li>
          <strong>Enter material &amp; print time (or import a sliced file):</strong> Type grams (or mL) and duration
          from your slicer, or upload <code>.gcode</code>, Prusa <code>.bgcode</code>, or sliced <code>.gcode.3mf</code>{' '}
          in <em>Import Print File</em>.
        </li>
        <li>
          <strong>Add real overhead in Business Pricing:</strong> Expand only the sections that apply to your shop —
          printer depreciation or resin FEP/LCD wear, active labor, failure rate, and marketplace fees.
        </li>
        <li>
          <strong>Check break-even &amp; export:</strong> Compare recommended selling price against break-even,
          download a formula-safe CSV or internal cost PDF, or generate a clean customer quotation PDF that hides
          internal margins.
        </li>
      </ol>

      <h2>Transparent Calculation Formulas</h2>
      <p>
        Every result in ThreeMelo comes from auditable, deterministic formulas with zero hidden rounding in
        intermediate steps (customer quotations multiply the currency-rounded unit price by quantity so invoice
        lines always reconcile).
      </p>

      <h3>FDM filament, resin &amp; electricity</h3>
      <p className="pc-formula">
        FDM material cost = (model_grams + supports_or_purge_grams) × (spool_price / 1,000) × (1 + waste_rate)
        <br />
        Resin material cost = (model_mL + support_and_drain_mL) × (bottle_price / bottle_mL) × (1 + waste_rate)
        <br />
        Electricity cost = (average_watts / 1,000) × print_hours × electricity_rate_per_kWh
      </p>
      <p>
        <strong>Important power note:</strong> Always enter <em>measured average printing watts</em>, not your
        printer’s power-supply maximum. A 350 W power supply typically averages 95–125 W while printing PLA once the
        heated bed stabilizes.
      </p>

      <h3>Machine wear, resin consumables &amp; expected failure retries</h3>
      <p className="pc-formula">
        Printer depreciation / hr = (purchase_price − residual_value) / lifetime_hours
        <br />
        Resin wear &amp; cleaning = (FEP_cost / prints_per_sheet) × plates + (LCD_cost / LCD_hours) × hours + IPA_cost + wash_cure_electricity
        <br />
        Expected failure allowance = repeatable_cost × (completion_fraction × failure_rate) / (1 − failure_rate)
      </p>
      <p>
        When <code>completion_fraction = 100%</code> (full-loss failure), the retry formula equals the exact
        geometric series <code>cost / (1 − f) − cost</code>. Setting <code>completion_fraction = 50%</code> models
        failures caught halfway through a print. Expected post-failure filament/resin usage and machine hours update
        automatically according to your repeatable-cost checkboxes.
      </p>

      <h3>Pricing methods: markup, fee-adjusted markup, target net margin &amp; break-even</h3>
      <p className="pc-formula">
        Effective revenue fee rate (k) = marketplace_rate × m_tax_factor + payment_rate × p_tax_factor
        <br />
        where tax_factor = (1 + tax_rate) if that fee applies to tax-inclusive gross checkout, else 1
        <br />
        Conventional markup: unit_price = all_in_unit_cost × (1 + markup)
        <br />
        Fee-adjusted markup: unit_price = (total_cost × (1 + markup) − buyer_shipping + fixed_and_shipping_fees) / (quantity × (1 − k))
        <br />
        Target net margin (g): unit_price = (total_cost − buyer_shipping + fixed_and_shipping_fees) / (quantity × (1 − k − g))
        <br />
        Break-even unit price: break_even = (total_cost − buyer_shipping + fixed_and_shipping_fees) / (quantity × (1 − k))
      </p>

      <h2>Markup vs. Profit Margin Reference Table</h2>
      <p>
        Confusing markup with profit margin is one of the most common pricing mistakes in 3D printing businesses.
        The table below compares equivalent ratios before platform fees:
      </p>
      <div className="pc-table-wrap">
        <table className="pc-table">
          <thead>
            <tr>
              <th>Markup over cost</th>
              <th>Multiplier</th>
              <th>Equivalent profit margin (no fees)</th>
              <th>Selling price for $10.00 cost</th>
              <th>Gross profit</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>25%</td><td>1.25×</td><td>20.0%</td><td>$12.50</td><td>$2.50</td></tr>
            <tr><td>50%</td><td>1.50×</td><td>33.3%</td><td>$15.00</td><td>$5.00</td></tr>
            <tr><td>100%</td><td>2.00×</td><td>50.0%</td><td>$20.00</td><td>$10.00</td></tr>
            <tr><td>150%</td><td>2.50×</td><td>60.0%</td><td>$25.00</td><td>$15.00</td></tr>
            <tr><td>200%</td><td>3.00×</td><td>66.7%</td><td>$30.00</td><td>$20.00</td></tr>
            <tr><td>300%</td><td>4.00×</td><td>75.0%</td><td>$40.00</td><td>$30.00</td></tr>
          </tbody>
        </table>
      </div>

      <h2>Filament Density &amp; Meters per 1 kg Spool Reference</h2>
      <p>
        Use these representative polymer densities to convert between filament length (such as Cura’s meter-based
        G-code metadata) and grams. Actual density varies slightly by pigment, filler, and brand — always override
        with your spool datasheet when available. PETG is standardized at <strong>1.27 g/cm³</strong> across both
        this calculator and ThreeMelo’s <a href="/stl-volume-calculator/">STL Volume Calculator</a>.
      </p>
      <div className="pc-table-wrap">
        <table className="pc-table">
          <thead>
            <tr>
              <th>Material</th>
              <th>Reference density (g/cm³)</th>
              <th>Meters per 1 kg (1.75 mm)</th>
              <th>Meters per 1 kg (2.85 mm)</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>PLA / PLA+</td><td>1.24</td><td>335.3 m</td><td>126.4 m</td></tr>
            <tr><td>PETG</td><td>1.27</td><td>327.4 m</td><td>123.4 m</td></tr>
            <tr><td>ABS</td><td>1.04</td><td>399.8 m</td><td>150.7 m</td></tr>
            <tr><td>ASA</td><td>1.07</td><td>388.6 m</td><td>146.5 m</td></tr>
            <tr><td>TPU</td><td>1.21</td><td>343.6 m</td><td>129.5 m</td></tr>
            <tr><td>Nylon (PA)</td><td>1.10</td><td>378.0 m</td><td>142.5 m</td></tr>
            <tr><td>Polycarbonate (PC)</td><td>1.20</td><td>346.5 m</td><td>130.6 m</td></tr>
          </tbody>
        </table>
      </div>

      <h2>Marketplace &amp; Payment Processing Fee Reference (US, Checked December 2026)</h2>
      <p>
        Marketplace presets in Business Pricing are editable starting points grounded in published US fee schedules.
        Regional VAT rules, store subscriptions, optional advertising (such as Etsy Offsite Ads at 12–15%), and
        category exceptions can change your actual payout — verify your account’s current fee schedule before quoting.
      </p>
      <div className="pc-table-wrap">
        <table className="pc-table">
          <thead>
            <tr>
              <th>Platform (US Standard)</th>
              <th>% Fee &amp; Fee Base</th>
              <th>Fixed Fees</th>
              <th>Official Reference (Checked 2026-12-23)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Etsy (US)</td>
              <td>6.5% transaction (item + buyer shipping, excl. US sales tax) + 3.0% Etsy Payments (gross incl. tax)</td>
              <td>$0.20/item listing + $0.25/order payment</td>
              <td><a href="https://help.etsy.com/hc/en-us/articles/360035902374-Beginner-s-Guide-to-Etsy-Fees" rel="noopener noreferrer" target="_blank">Etsy Seller Fees Help</a></td>
            </tr>
            <tr>
              <td>Shopify Payments (Basic US)</td>
              <td>2.9% card processing (gross checkout incl. shipping &amp; tax)</td>
              <td>$0.30/order (excl. monthly plan)</td>
              <td><a href="https://www.shopify.com/pricing" rel="noopener noreferrer" target="_blank">Shopify Pricing</a></td>
            </tr>
            <tr>
              <td>eBay (US most categories)</td>
              <td>13.6% final value fee (gross total incl. shipping &amp; tax)</td>
              <td>$0.40/order over $10 ($0.30 ≤ $10)</td>
              <td><a href="https://www.ebay.com/help/selling/fees-credits-invoices/selling-fees?id=4822" rel="noopener noreferrer" target="_blank">eBay Selling Fees</a></td>
            </tr>
            <tr>
              <td>Stripe (US standard cards)</td>
              <td>2.9% domestic card charge (gross total)</td>
              <td>$0.30/order</td>
              <td><a href="https://stripe.com/pricing" rel="noopener noreferrer" target="_blank">Stripe Pricing</a></td>
            </tr>
            <tr>
              <td>PayPal Checkout (US)</td>
              <td>3.49% commercial checkout (gross total)</td>
              <td>$0.49/order</td>
              <td><a href="https://www.paypal.com/us/webapps/mpp/merchant-fees" rel="noopener noreferrer" target="_blank">PayPal Merchant Fees</a></td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>Verified Worked Examples</h2>
      <p>
        Each example below is computed directly by the ThreeMelo engine and can be loaded with one click using the
        example buttons above the calculator.
      </p>
      <div className="pc-example-grid">
        <div className="pc-example-card">
          <h3>1. Beginner PLA Phone Stand (Hobby)</h3>
          <p>
            <strong>Inputs:</strong> 60 g PLA at $22/kg, 3 h print at 95 W average and $0.15/kWh (Quick Estimate).
          </p>
          <p>
            <strong>Breakdown:</strong> $1.32 filament + $0.04 electricity = <strong>$1.36 production cost</strong>.
          </p>
        </div>
        <div className="pc-example-card">
          <h3>2. Small Business Batch (10 PETG Brackets on Etsy US)</h3>
          <p>
            <strong>Inputs:</strong> 10 items (5/plate, 2 plates × 4 h), 35 g + 3 g supports each @ $26/kg, $799 printer
            (4,500 h life + $0.15/h maint.), 3 min/item + 15 min batch @ $24/h, 8% failure rate, $0.85/item packaging,
            10 separate Etsy US orders, 8% sales tax, 30% target net margin.
          </p>
          <p>
            <strong>Result:</strong> $31.73 production ($3.17/ea) + $8.50 packaging = $40.23 all-in; Etsy fees $11.73;
            break-even <strong>$4.96/ea</strong>; recommended price <strong>$7.42/ea</strong> (before tax); net profit{' '}
            <strong>$22.27 (30.0% net margin)</strong>. Expected post-failure usage: 413.0 g &amp; 8.70 h.
          </p>
        </div>
        <div className="pc-example-card">
          <h3>3. SLA/MSLA Resin Miniatures (Plate of 4)</h3>
          <p>
            <strong>Inputs:</strong> 38 mL model + 12 mL supports per plate of 4 ABS-Like miniatures ($34/L), 3 h 15 m
            @ 65 W, $399 printer (2,500 h life), 15 min wash/cure + 25 mL IPA ($12/L), $8 FEP (40 plates), $90 LCD
            (2,000 h), $0.30/mini gloves &amp; filters, 26 min total labor @ $20/h, 10% failure rate, $0.60/mini
            packaging, 35% target net margin.
          </p>
          <p>
            <strong>Result:</strong> $1.70 resin + $0.03 power + $0.30 wash/IPA + $0.35 FEP/LCD + $0.52 printer +
            $8.67 labor + $1.20 consumables + $0.29 failure = <strong>$13.05 production ($3.26/mini)</strong>;
            recommended price <strong>$5.94/mini</strong>; net profit <strong>$8.32 (35.0% margin)</strong>.
          </p>
        </div>
      </div>

      <h2>Why STL Volume Estimates Differ From Sliced Material Consumption</h2>
      <p>
        Because raw STL files contain only surface geometry, solid mesh volume should never be equated with actual
        FDM filament consumption. Consider a <strong>50 × 50 × 50 mm PLA cube</strong> (125 cm³ enclosed volume,
        150 cm² surface area, 1.24 g/cm³):
      </p>
      <ul>
        <li>
          <strong>100% solid STL mass:</strong> <strong>155.0 g</strong> (assumes completely solid plastic).
        </li>
        <li>
          <strong>ThreeMelo shell + infill range (2 walls, 0.2 mm layers, 15% infill):</strong>{' '}
          <strong>28.9–39.1 g</strong> (midpoint <strong>34.0 g</strong>, ~22% of solid) — excluding supports, brims,
          and multi-color purge towers.
        </li>
        <li>
          <strong>Actual slicer G-code / BGCODE / sliced 3MF:</strong> Exact grams and print time including walls,
          top/bottom skins, infill pattern, supports, skirt/brim, and prime towers.
        </li>
      </ul>
      <p>
        For quoting customers or estimating complex prints with supports, always import a sliced file from your
        slicer or inspect your toolpaths in our <a href="/gcode-viewer/">G-code Viewer</a> and mesh dimensions in
        the <a href="/stl-volume-calculator/">STL Volume Calculator</a> or <a href="/stl-viewer/">STL Viewer</a>.
      </p>

      <h2>Assumptions &amp; Limitations</h2>
      <ul>
        <li>
          <strong>Not a slicer:</strong> Local file import reads slicer metadata headers only — it never executes
          machine commands or estimates print duration from raw STL meshes.
        </li>
        <li>
          <strong>Supported formats &amp; tested variants:</strong> Plain-text <code>.gcode/.gco/.g</code>, tested Prusa{' '}
          <code>.bgcode</code> v1 variants (None &amp; Deflate INI metadata blocks with CRC32 validation;
          Heatshrink-compressed metadata blocks are explicitly rejected), tested sliced <code>.3mf/.gcode.3mf</code>{' '}
          variants (<code>Metadata/slice_info.config</code> and embedded <code>Metadata/plate_*.gcode</code>), and
          closed <code>.stl</code> meshes up to 50 MiB and 100,000 triangles. Compatibility is verified against
          specification-derived fixtures rather than every desktop slicer release; un-sliced geometry-only 3MF files
          and unsupported variants fail gracefully so you can enter slicer totals manually.
        </li>
        <li>
          <strong>Tax &amp; accounting disclaimer:</strong> Collected sales tax / VAT is excluded from profit and
          modeled as a pass-through remittance. This tool provides engineering and pricing estimates, not legal, tax,
          or accounting advice. See our <a href="/privacy/">privacy policy</a> for browser-local data details, or
          report a slicer format or fee-schedule change via our <a href="/contact/">contact page</a> or{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
        </li>
      </ul>

      <h2>Frequently Asked Questions</h2>
      {faqs.map(([question, answer]) => (
        <details key={question}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>
      ))}
    </article>
  );
}
