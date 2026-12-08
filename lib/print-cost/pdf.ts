import type { ReportRow } from './exports.ts';
/** Local canvas typography supports Unicode using installed/site fonts. Pages are embedded as JPEGs.
 * This deliberately avoids a font/parser dependency. Text is visually rendered, not searchable PDF text.
 */
export async function reportPdf(rows: ReportRow[]): Promise<Blob> {
  await document.fonts.ready;
  const width = 1190, height = 1684, margin = 84, bottom = 1540;
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d'); if (!context) throw Error('PDF rendering is unavailable in this browser.');
  const ctx: CanvasRenderingContext2D = context;
  const pages: Uint8Array[] = []; let y = 0;
  const start = () => { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height); ctx.fillStyle = '#6d28d9'; ctx.fillRect(margin, 66, 56, 6); y = 112; };
  const finish = () => {
    ctx.font = '20px Arial, sans-serif'; ctx.fillStyle = '#475569'; ctx.fillText(`ThreeMelo  •  Page ${pages.length + 1}`, margin, 1600);
    pages.push(Uint8Array.from(atob(canvas.toDataURL('image/jpeg', .94).split(',')[1]), c => c.charCodeAt(0)));
  };
  function lines(text: string, available: number): string[] {
    const out: string[] = [];
    for (const paragraph of text.split(/\r?\n/)) {
      let line = '';
      // Character fallback wraps unbroken names and URLs instead of clipping.
      for (const token of paragraph.split(/(\s+)/)) {
        if (ctx.measureText(line + token).width <= available) { line += token; continue; }
        if (line.trim()) out.push(line.trimEnd()); line = '';
        for (const char of token.trimStart()) { if (ctx.measureText(line + char).width > available && line) { out.push(line); line = ''; } line += char; }
      }
      out.push(line.trimEnd());
    }
    return out;
  }
  start();
  for (const row of rows) {
    const size = row.heading ? 30 : 23, lineHeight = row.heading ? 44 : 34;
    ctx.font = `${row.heading ? '600' : '400'} ${size}px "Inter Variable", Arial, sans-serif`;
    const labelWidth = 350, valueX = margin + labelWidth + 24;
    const labelLines = lines(row.label, row.value ? labelWidth : width - 2 * margin), valueLines = row.value ? lines(row.value, width - margin - valueX) : [];
    const count = Math.max(labelLines.length, valueLines.length);
    if (y + Math.min(count, 3) * lineHeight > bottom) { finish(); start(); }
    for (let i = 0; i < count; i++) {
      if (y + lineHeight > bottom) { finish(); start(); }
      ctx.font = `${row.heading ? '600' : '400'} ${size}px "Inter Variable", Arial, sans-serif`;
      ctx.fillStyle = row.heading ? '#5b21b6' : '#334155'; if (labelLines[i]) ctx.fillText(labelLines[i], margin, y);
      ctx.fillStyle = '#0f172a'; if (valueLines[i]) ctx.fillText(valueLines[i], valueX, y);
      y += lineHeight;
    }
    y += 15; ctx.strokeStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(margin, y - 26); ctx.lineTo(width - margin, y - 26); ctx.stroke(); y += 10;
  }
  finish();
  const enc = new TextEncoder(), chunks: Uint8Array[] = [], offsets = [0]; let length = 0;
  const push = (s: string | Uint8Array) => { const b = typeof s === 'string' ? enc.encode(s) : s; chunks.push(b); length += b.length; };
  const object = (id: number, data: string | (string | Uint8Array)[]) => { offsets[id] = length; push(`${id} 0 obj\n`); for (const part of Array.isArray(data) ? data : [data]) push(part); push('\nendobj\n'); };
  push('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>'); object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  pages.forEach((bytes, i) => { const id = 3 + i * 3, commands = 'q 595 0 0 842 0 0 cm /Im0 Do Q\n';
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`);
    object(id + 1, [`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`, bytes, '\nendstream']);
    object(id + 2, `<< /Length ${commands.length} >>\nstream\n${commands}endstream`);
  });
  const xref = length, count = 3 + pages.length * 3;
  push(`xref\n0 ${count}\n0000000000 65535 f \n${offsets.slice(1).map(n => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const output = new Uint8Array(length); let cursor = 0; for (const chunk of chunks) { output.set(chunk, cursor); cursor += chunk.length; }
  return new Blob([output], { type: 'application/pdf' });
}
