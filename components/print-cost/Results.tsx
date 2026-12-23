'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { money } from '../../lib/print-cost/engine.ts';
import type { BusinessHeader, CostInput, CostResult, Quote } from '../../lib/print-cost/types.ts';

const QuotationDrawer = dynamic(() => import('./QuotationDrawer.tsx'), {
  ssr: false,
  loading: () => <p className="pc-hint">Loading quotation editor…</p>,
});

export default function Results({
  input, result, quote, setQuote, savedHeader, onSaveHeader, onClearHeader, onStatus,
}: {
  input: CostInput;
  result: CostResult | null;
  quote: Quote;
  setQuote: (next: Quote) => void;
  savedHeader?: BusinessHeader;
  onSaveHeader: (header: BusinessHeader) => void;
  onClearHeader: () => void;
  onStatus: (message: string) => void;
}) {
  const [fallback, setFallback] = useState('');
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const fmt = (n: number) => money(n, input.currency);
  const pct = (n: number | null) => n === null ? 'Undefined' : `${(n * 100).toFixed(1)}%`;
  const maxCategory = result ? result.categories.reduce((a, b) => b.value > a.value ? b : a, result.categories[0]) : null;
  const activeCategories = result ? result.categories.filter(c => c.value > 0) : [];

  async function copyText(text: string, okMsg: string, fallbackMsg: string) {
    try {
      await navigator.clipboard.writeText(text);
      setFallback('');
      onStatus(okMsg);
    } catch {
      setFallback(text);
      onStatus(fallbackMsg);
    }
  }

  async function copySummary() {
    if (!result) return;
    const { summary } = await import('../../lib/print-cost/exports.ts');
    await copyText(summary(input), 'Summary copied to clipboard.', 'Clipboard access is unavailable. Copy the text below.');
  }

  async function copyShareLink() {
    if (!result) return;
    try {
      const { shareUrl } = await import('../../lib/print-cost/transfer.ts');
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const url = shareUrl(input, origin);
      await copyText(
        url,
        'Non-PII estimate link copied (excludes project, business, and customer names).',
        'Clipboard unavailable. Copy the non-PII share link below.',
      );
    } catch (e) {
      onStatus(e instanceof Error ? e.message : 'Unable to create share link.');
    }
  }

  async function exportCsv() {
    if (!result) return;
    const { costCsv, safeFilename, downloadFile } = await import('../../lib/print-cost/exports.ts');
    downloadFile(new Blob([costCsv(input)], { type: 'text/csv;charset=utf-8' }), safeFilename(input.project, '-cost-report.csv'));
    onStatus('CSV report downloaded.');
  }

  async function exportInternalPdf() {
    if (!result) return;
    setPdfBusy(true);
    try {
      const [{ reportRows, safeFilename, downloadFile }, { reportPdf }] = await Promise.all([
        import('../../lib/print-cost/exports.ts'),
        import('../../lib/print-cost/pdf.ts'),
      ]);
      const blob = await reportPdf(reportRows(input, quote, false));
      downloadFile(blob, safeFilename(input.project, '-internal-cost.pdf'));
      onStatus('Internal cost PDF downloaded.');
    } catch (e) {
      onStatus(e instanceof Error ? e.message : 'PDF download failed.');
    } finally {
      setPdfBusy(false);
    }
  }

  const lossWarning = result && input.level === 'advanced' && result.profit < 0;

  return (
    <aside className="pc-sidebar" aria-label="Calculated cost summary">
      <div className="pc-results" id="pc-results">
        <span className="pc-eyebrow">
          {input.technology === 'resin' ? 'RESIN ESTIMATE' : 'FDM ESTIMATE'} · {input.level === 'quick' ? 'QUICK' : 'BUSINESS'}
        </span>
        {!result ? (
          <div role="alert" className="pc-error">
            <h2>Fix highlighted inputs</h2>
            <p>Cost totals and exports are paused until every input is valid.</p>
          </div>
        ) : (
          <>
            <h2>Total production cost</h2>
            <p className="pc-total" data-testid="production-total">{fmt(result.production)}</p>
            <p className="pc-unit">
              <strong data-testid="unit-cost">{fmt(result.unitCost)}</strong> per item · {input.quantity} {input.quantity === 1 ? 'item' : 'items'} · {result.jobs} {result.jobs === 1 ? 'job' : 'jobs'}
            </p>

            {input.level === 'advanced' ? (
              <>
                <div className="pc-summary-grid">
                  <div>
                    <span>Recommended selling price</span>
                    <strong data-testid="selling-price">{fmt(result.price)}</strong>
                    <small>
                      Before tax · Break-even <strong data-testid="break-even-price">{fmt(result.breakEven)}</strong>
                    </small>
                  </div>
                  <div>
                    <span>Estimated net profit</span>
                    <strong data-testid="net-profit" className={result.profit < 0 ? 'pc-error' : 'pc-positive'}>
                      {fmt(result.profit)}
                    </strong>
                    <small>Net margin {pct(result.margin)} · Fees {fmt(result.fees)}</small>
                  </div>
                </div>
                {lossWarning && (
                  <p className="pc-warning-box" role="alert">
                    <strong>Negative profit ({fmt(result.profit)}):</strong> Your selling price ({fmt(result.price)}) is below break-even ({fmt(result.breakEven)}) after selling fees and expenses. Raise the price, switch to <em>Fee-adjusted markup</em>, or choose <em>Target net margin</em>.
                  </p>
                )}
              </>
            ) : (
              <p className="pc-callout">
                Quick Estimate includes {input.technology === 'resin' ? 'resin + printer electricity' : 'filament + printer electricity'} only. Switch to <strong>Business Pricing</strong> for machine wear, labor, failures, marketplace fees and profit margin.
              </p>
            )}

            <h3>Production cost breakdown</h3>
            <div className="pc-stack" aria-hidden="true">
              {activeCategories.map(c => (
                <span key={c.label} style={{ flex: c.value, background: c.color }} title={`${c.label}: ${fmt(c.value)}`} />
              ))}
            </div>
            <dl className="pc-breakdown">
              {result.categories
                .filter(c => c.value > 0 || c.label === 'Material' || c.label === 'Resin material' || c.label === 'Electricity')
                .map(c => (
                  <div key={c.label}>
                    <dt>
                      <i style={{ background: c.color }} aria-hidden="true" />
                      {c.label}
                      {result.production > 0 && <small>{(c.value / result.production * 100).toFixed(0)}%</small>}
                    </dt>
                    <dd>{fmt(c.value)}</dd>
                  </div>
                ))}
            </dl>
            {maxCategory && maxCategory.value > 0 && (
              <p className="pc-insight">
                Largest cost driver: <strong>{maxCategory.label}</strong> ({(maxCategory.value / result.production * 100).toFixed(0)}%).
              </p>
            )}

            <details className="pc-metrics">
              <summary>Usage, fees &amp; batch metrics</summary>
              <dl className="pc-breakdown">
                {input.technology === 'resin' ? (
                  <div>
                    <dt>Resin used {input.failureRate > 0 && input.level === 'advanced' ? '(nominal / expected)' : ''}</dt>
                    <dd>
                      {result.resinUsedMl.toFixed(1)} mL
                      {input.failureRate > 0 && input.level === 'advanced' ? ` / ${result.expectedResinMl.toFixed(1)} mL` : ''}
                    </dd>
                  </div>
                ) : (
                  <div>
                    <dt>Filament used {input.failureRate > 0 && input.level === 'advanced' ? '(nominal / expected)' : ''}</dt>
                    <dd>
                      {result.materialGrams.toFixed(1)} g
                      {input.failureRate > 0 && input.level === 'advanced' ? ` / ${result.expectedMaterialGrams.toFixed(1)} g` : ''}
                    </dd>
                  </div>
                )}
                <div>
                  <dt>Machine hours {input.failureRate > 0 && input.level === 'advanced' ? '(nominal / expected)' : ''}</dt>
                  <dd>
                    {result.hours.toFixed(2)} h
                    {input.failureRate > 0 && input.level === 'advanced' ? ` / ${result.expectedHours.toFixed(2)} h` : ''}
                  </dd>
                </div>
                <div>
                  <dt>Electricity</dt>
                  <dd>
                    {result.energyKwh.toFixed(3)} kWh
                    {input.failureRate > 0 && input.level === 'advanced' ? ` (${result.expectedEnergyKwh.toFixed(3)} exp.)` : ''}
                  </dd>
                </div>
                {input.level === 'advanced' && (
                  <>
                    <div><dt>All-in cost / item</dt><dd>{fmt(result.allInUnit)}</dd></div>
                    <div><dt>Packaging + seller shipping</dt><dd>{fmt(result.sellingExpenses)}</dd></div>
                    {result.buyerShipping > 0 && <div><dt>Shipping billed to buyer</dt><dd>{fmt(result.buyerShipping)}</dd></div>}
                    <div><dt>Marketplace % fee</dt><dd>{fmt(result.marketplaceFee)}</dd></div>
                    <div><dt>Payment % fee</dt><dd>{fmt(result.paymentFee)}</dd></div>
                    <div><dt>Fixed selling fees ({input.orders} {input.orders === 1 ? 'order' : 'orders'})</dt><dd>{fmt(result.fixedFees)}</dd></div>
                    <div><dt>Gross batch revenue (pre-tax)</dt><dd>{fmt(result.revenue)}</dd></div>
                    <div><dt>Collected sales tax (remitted)</dt><dd>{fmt(result.tax)}</dd></div>
                    <div><dt>Customer gross checkout</dt><dd>{fmt(result.grossCollected)}</dd></div>
                    <div><dt>Markup over total cost</dt><dd>{pct(result.markup)}</dd></div>
                    <div><dt>Effective % fee rate</dt><dd>{pct(result.effectiveFeeRate)}</dd></div>
                  </>
                )}
              </dl>
            </details>
          </>
        )}

        <section className="pc-export" aria-label="Export and share">
          <h2>Export &amp; share</h2>
          <div className="pc-actions">
            <button type="button" disabled={!result} onClick={copySummary}>Copy summary</button>
            <button type="button" disabled={!result} onClick={copyShareLink}>Copy share link</button>
          </div>
          <div className="pc-actions">
            <button type="button" disabled={!result} onClick={exportCsv}>Download CSV</button>
            <button type="button" disabled={!result || pdfBusy} onClick={exportInternalPdf}>
              {pdfBusy ? 'Building PDF…' : 'Internal cost PDF'}
            </button>
          </div>
          {fallback && (
            <textarea
              aria-label="Copyable summary"
              readOnly
              rows={5}
              value={fallback}
              onFocus={e => e.target.select()}
            />
          )}
          <details
            className="pc-quotation"
            open={quoteOpen}
            onToggle={e => setQuoteOpen((e.currentTarget as HTMLDetailsElement).open)}
          >
            <summary>Customer quotation PDF</summary>
            {quoteOpen && (
              <QuotationDrawer
                input={input}
                result={result}
                quote={quote}
                setQuote={setQuote}
                savedHeader={savedHeader}
                onSaveHeader={onSaveHeader}
                onClearHeader={onClearHeader}
                onStatus={onStatus}
              />
            )}
          </details>
        </section>
      </div>
    </aside>
  );
}
