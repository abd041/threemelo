'use client';
import { useEffect, useState } from 'react';
import { Field } from './Fields.tsx';
import { money } from '../../lib/print-cost/engine.ts';
import { reportRows, safeFilename, downloadFile } from '../../lib/print-cost/exports.ts';
import type { BusinessHeader, CostInput, CostResult, Quote } from '../../lib/print-cost/types.ts';

export default function QuotationDrawer({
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
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!quote.date) setQuote({ ...quote, date: new Date().toISOString().slice(0, 10) });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function exportQuotePdf() {
    if (!result) return;
    if (quote.date && quote.validUntil && quote.validUntil < quote.date) {
      onStatus('Valid-until date must be on or after the quotation date.');
      return;
    }
    setBusy(true);
    try {
      const { reportPdf } = await import('../../lib/print-cost/pdf.ts');
      const rows = reportRows(input, quote, true);
      const blob = await reportPdf(rows);
      downloadFile(blob, safeFilename(input.project, '-customer-quotation.pdf'));
      onStatus('Customer quotation PDF downloaded (selectable vector text when supported; never stores customer details).');
    } catch (e) {
      onStatus(e instanceof Error ? e.message : 'PDF download failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pc-quote-body">
      <p className="pc-hint">
        Customer-facing PDFs show unit price, subtotal, tax and total — never internal material costs, fees or profit.
        Customer details stay in memory for this session only and are never saved to localStorage or shared links.
      </p>
      <div className="pc-grid">
        <Field id="pc-q-business" label="Business or maker name">
          <input id="pc-q-business" maxLength={120} value={quote.business} onChange={e => setQuote({ ...quote, business: e.target.value })} />
        </Field>
        <Field id="pc-q-customer" label="Customer name" hint="Session-only (never saved)">
          <input id="pc-q-customer" maxLength={120} value={quote.customer} onChange={e => setQuote({ ...quote, customer: e.target.value })} />
        </Field>
        <Field id="pc-q-ref" label="Quotation reference">
          <input id="pc-q-ref" maxLength={80} value={quote.reference} onChange={e => setQuote({ ...quote, reference: e.target.value })} />
        </Field>
        <Field id="pc-q-date" label="Quotation date">
          <input id="pc-q-date" type="date" value={quote.date} onChange={e => setQuote({ ...quote, date: e.target.value })} />
        </Field>
        <Field id="pc-q-valid" label="Valid-until date">
          <input id="pc-q-valid" type="date" value={quote.validUntil} onChange={e => setQuote({ ...quote, validUntil: e.target.value })} />
        </Field>
      </div>
      <Field id="pc-q-notes" label="Quotation notes & terms">
        <textarea id="pc-q-notes" rows={3} maxLength={2000} value={quote.notes} onChange={e => setQuote({ ...quote, notes: e.target.value })} />
      </Field>
      <div className="pc-actions">
        <button
          type="button"
          onClick={() => onSaveHeader({
            business: quote.business.trim(),
            referencePrefix: quote.reference.replace(/\d+$/, '').trim() || 'Q-',
            defaultNotes: quote.notes.trim().slice(0, 600),
          })}
        >
          Remember business header locally
        </button>
        {savedHeader && (
          <button type="button" onClick={onClearHeader}>Clear saved header</button>
        )}
      </div>
      {result && input.level === 'advanced' && (
        <p className="pc-hint">
          Quoted unit: <strong>{money(result.quoteUnitPrice, input.currency)}</strong> · Subtotal:{' '}
          <strong>{money(result.quoteSubtotal, input.currency)}</strong> · Total:{' '}
          <strong>{money(result.quoteTotal, input.currency)}</strong>
        </p>
      )}
      <button
        type="button"
        className="pc-primary"
        disabled={!result || input.level !== 'advanced' || busy}
        onClick={exportQuotePdf}
      >
        {busy ? 'Generating PDF…' : 'Download quotation PDF'}
      </button>
    </div>
  );
}
