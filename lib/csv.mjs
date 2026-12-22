/**
 * RFC-4180 CSV cell formatting with spreadsheet formula-injection neutralization.
 * Preserves legitimate finite numeric values (including negative coordinates/values)
 * while neutralizing string values that could execute as spreadsheet formulas.
 */
const FORMULA_PREFIX = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/;

export function csvCell(value, {quoteNumbers = false} = {}) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '""';
    const text = String(value);
    return quoteNumbers ? `"${text}"` : text;
  }
  let text = String(value ?? '');
  if (FORMULA_PREFIX.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function csvRow(values, options) {
  return values.map(value => csvCell(value, options)).join(',');
}
