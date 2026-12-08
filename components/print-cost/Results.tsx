'use client';
import { useEffect, useState } from 'react';
import type { CostInput, CostResult } from '../../lib/print-cost/types.ts';
import { money } from '../../lib/print-cost/engine.ts';
export default function Results({ input, result, error }: { input: CostInput; result: CostResult | null; error: string }) {
  const [announcement, setAnnouncement] = useState('');
  const summary = result ? `Estimated production cost ${money(result.production, input.currency)}, ${money(result.unitCost, input.currency)} per item.` : 'Results unavailable. Correct the highlighted inputs.';
  useEffect(() => { const timer = setTimeout(() => setAnnouncement(summary), 900); return () => clearTimeout(timer); }, [summary]);
  const m = (v: number) => money(v, input.currency), advanced = input.level === 'advanced';
  const largest = result?.categories.reduce((a, b) => b.value > a.value ? b : a);
  return <section className="pc-results" id="pc-results" aria-labelledby="pc-results-title"><span className="pc-eyebrow">YOUR ESTIMATE</span><h2 id="pc-results-title">{advanced ? 'Production cost' : 'Basic production cost'}</h2>
    <span className="pc-sr" role="status">{announcement}</span>
    {!result ? <p className="pc-error" role="alert">{error} Correct the highlighted fields; advanced inputs are in Advanced Pricing. Totals and exports are withheld until valid.</p> : <>
      <div className="pc-total" data-testid="production-total">{m(result.production)}</div><p className="pc-unit"><strong data-testid="unit-cost">{m(result.unitCost)}</strong> per item · {input.quantity} {input.quantity === 1 ? 'item' : 'items'} / {result.jobs} {result.jobs === 1 ? 'job' : 'jobs'}</p>
      {advanced ? <><div className="pc-summary-grid"><div><span>Selling price / item</span><strong data-testid="selling-price">{m(result.price)}</strong><small>before tax</small></div><div><span>Estimated net profit</span><strong data-testid="net-profit" className={result.profit < 0 ? 'pc-error' : ''}>{m(result.profit)}</strong><small>whole batch</small></div></div><p className="pc-hint">After the production expenses, packaging, seller-paid shipping and fees entered here. Other business expenses are excluded.</p></> : <p className="pc-callout">Quick estimate includes material and electricity only. Switch to Advanced Pricing for machine wear, labor, waste, failure allowance and selling expenses.</p>}
      <h3>Production cost breakdown</h3><div className="pc-stack" aria-hidden="true">{result.categories.filter(c => c.value > 0).map(c => <span key={c.label} style={{ background: c.color, width: `${result.production ? c.value / result.production * 100 : 0}%` }}/>)}</div>
      <dl className="pc-breakdown">{result.categories.filter(c => advanced || ['Material', 'Electricity'].includes(c.label)).map(c => <div key={c.label}><dt><i aria-hidden="true" style={{ background: c.color }}/>{c.label}<small>{result.production ? (c.value / result.production * 100).toFixed(1) : '0.0'}%</small></dt><dd>{m(c.value)}</dd></div>)}</dl>
      {largest && result.production > 0 && <p className="pc-insight">{largest.label} is your largest production expense at {(largest.value / result.production * 100).toFixed(1)}%.</p>}
      {advanced && result.price < result.breakEven && <p className="pc-error">The selling price is below your estimated break-even price.</p>}
      <details className="pc-metrics"><summary>Energy, batch &amp; pricing details</summary><dl className="pc-breakdown">
        {[['Material before failures', `${result.materialGrams.toFixed(2)} g`], ['Print duration before failures', `${result.hours.toFixed(3)} h`], ['Energy before failures', `${result.energyKwh.toFixed(4)} kWh`], ['Electricity / item', m(result.electricity / input.quantity)], ['Electricity / batch', m(result.electricity)], ...(advanced ? [
          ['Effective machine rate', `${m(result.machineHour)} / h`], ['Shared expense / item', m(result.shared / input.quantity)], ['Final job items', String(result.lastItems)], ['Packaging / batch', m(result.packaging)], ['Shipping / batch', m(result.shipping)], ['Selling fees / batch', m(result.fees)], ['All costs before fees / item', m(result.allInUnit)], ['Break-even price / item', m(result.breakEven)], ['Batch revenue before tax', m(result.revenue)], ['Gross profit before selling expenses', m(result.grossProfit)], ['Net profit margin', result.margin === null ? 'Undefined (zero revenue)' : `${(result.margin * 100).toFixed(2)}%`], ['Markup before fees', result.markup === null ? 'Undefined (zero costs)' : `${(result.markup * 100).toFixed(2)}%`], ['Collected tax (not profit)', m(result.tax)], [input.pricing === 'fixed' && input.fixedTaxInclusive ? 'Quotation unit incl. tax' : 'Quotation unit before tax', m(result.quoteUnitPrice)], [input.pricing === 'fixed' && input.fixedTaxInclusive ? 'Quotation subtotal incl. tax' : 'Quotation subtotal before tax', m(result.quoteSubtotal)], ['Quotation tax', m(result.quoteTax)], ['Customer total incl. tax', m(result.quoteTotal)], ['Profit at rounded quotation prices', m(result.quoteProfit)],
        ] : [])].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl></details><p className="pc-hint">Estimates use your assumptions. Calculations retain precision; displayed amounts are rounded for {input.currency}.</p>
    </>}
  </section>;
}
