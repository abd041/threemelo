import type { ReportRow } from './exports.ts';

/**
 * Checks whether all characters in the report can be safely encoded in PDF WinAnsi (Helvetica/Helvetica-Bold)
 * so we can emit crisp, searchable, selectable vector PDF text without external font dependencies.
 * Falls back automatically to high-resolution canvas rendering for non-WinAnsi Unicode scripts (e.g., CJK, Arabic, Cyrillic).
 */
const WIN_ANSI_EXTRA: Record<number, number> = {
  0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86,
  0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C,
  0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95,
  0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B,
  0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F,
};

export function canEncodeWinAnsi(rows: ReportRow[]): boolean {
  for (const r of rows) {
    for (const text of [r.label, r.value]) {
      for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        if (code === 0x09 || code === 0x0A || code === 0x0D) continue;
        if ((code >= 0x20 && code <= 0x7E) || (code >= 0xA0 && code <= 0xFF) || code in WIN_ANSI_EXTRA) continue;
        return false;
      }
    }
  }
  return true;
}

function pdfStringBytes(text: string): string {
  let out = '(';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    let b = code;
    if (code in WIN_ANSI_EXTRA) b = WIN_ANSI_EXTRA[code];
    else if (code === 0xA0) b = 0x20;
    if (b === 0x28 || b === 0x29 || b === 0x5C) out += '\\' + String.fromCharCode(b);
    else if (b >= 0x20 && b <= 0x7E) out += String.fromCharCode(b);
    else out += '\\' + b.toString(8).padStart(3, '0');
  }
  return out + ')';
}

function wrapMonoEstimate(text: string, maxChars: number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    let line = '';
    for (const token of para.split(/(\s+)/)) {
      if ((line + token).length <= maxChars) { line += token; continue; }
      if (line.trim()) out.push(line.trimEnd());
      line = '';
      const trimmed = token.trimStart();
      if (trimmed.length <= maxChars) { line = trimmed; continue; }
      for (let i = 0; i < trimmed.length; i += maxChars) {
        const slice = trimmed.slice(i, i + maxChars);
        if (i + maxChars < trimmed.length) out.push(slice);
        else line = slice;
      }
    }
    out.push(line.trimEnd());
  }
  return out.length ? out : [''];
}

/** Generates a genuine selectable-text vector PDF (A4, 595 x 842 pt) using standard Type1 Helvetica. */
export function buildVectorPdfBytes(rows: ReportRow[]): Uint8Array {
  const pageW = 595, pageH = 842, margin = 44, bottom = 64;
  const labelW = 185, valueX = margin + labelW + 14;
  const pageStreams: string[] = [];
  let cmds: string[] = [], y = 0;

  const startPage = () => {
    cmds = [
      '0.427 0.157 0.851 rg',
      `${margin} ${pageH - 38} 32 4 re f`,
    ];
    y = pageH - 64;
  };
  const finishPage = () => {
    const num = pageStreams.length + 1;
    cmds.push(
      '0.278 0.333 0.412 rg',
      `BT /F1 9 Tf ${margin} 34 Td ${pdfStringBytes(`ThreeMelo  •  Page ${num}`)} Tj ET`,
    );
    pageStreams.push(cmds.join('\n') + '\n');
  };

  startPage();
  for (const row of rows) {
    const font = row.heading ? '/F2' : '/F1';
    const size = row.heading ? 14 : 10.5;
    const lineH = row.heading ? 20 : 15;
    const labelMax = row.value ? Math.floor(labelW / (size * 0.54)) : Math.floor((pageW - margin * 2) / (size * 0.56));
    const valueMax = Math.floor((pageW - margin - valueX) / (size * 0.54));
    const lLines = wrapMonoEstimate(row.label, Math.max(12, labelMax));
    const vLines = row.value ? wrapMonoEstimate(row.value, Math.max(16, valueMax)) : [];
    const count = Math.max(lLines.length, vLines.length);
    if (y - Math.min(count, 3) * lineH < bottom) { finishPage(); startPage(); }
    for (let i = 0; i < count; i++) {
      if (y - lineH < bottom) { finishPage(); startPage(); }
      if (lLines[i]) {
        cmds.push(
          row.heading ? '0.357 0.129 0.714 rg' : '0.200 0.255 0.333 rg',
          `BT ${font} ${size} Tf ${margin} ${y.toFixed(1)} Td ${pdfStringBytes(lLines[i])} Tj ET`,
        );
      }
      if (vLines[i]) {
        cmds.push(
          '0.059 0.090 0.165 rg',
          `BT ${row.heading ? '/F2' : '/F1'} ${size} Tf ${valueX} ${y.toFixed(1)} Td ${pdfStringBytes(vLines[i])} Tj ET`,
        );
      }
      y -= lineH;
    }
    const ruleY = y + 4;
    cmds.push(`0.886 0.910 0.941 RG 0.6 w ${margin} ${ruleY.toFixed(1)} m ${pageW - margin} ${ruleY.toFixed(1)} l S`);
    y -= 9;
  }
  finishPage();

  const enc = new TextEncoder(), chunks: Uint8Array[] = [], offsets = [0];
  let length = 0;
  const push = (s: string | Uint8Array) => { const b = typeof s === 'string' ? enc.encode(s) : s; chunks.push(b); length += b.length; };
  const object = (id: number, data: string | (string | Uint8Array)[]) => {
    offsets[id] = length;
    push(`${id} 0 obj\n`);
    for (const part of Array.isArray(data) ? data : [data]) push(part);
    push('\nendobj\n');
  };

  push('%PDF-1.4\n');
  const pageIds = pageStreams.map((_, i) => 5 + i * 2);
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${pageStreams.length} /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] >>`);
  object(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  object(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  pageStreams.forEach((stream, i) => {
    const id = 5 + i * 2;
    const bytes = enc.encode(stream);
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${id + 1} 0 R >>`);
    object(id + 1, [`<< /Length ${bytes.length} >>\nstream\n`, bytes, 'endstream']);
  });
  const xref = length, count = 5 + pageStreams.length * 2;
  push(`xref\n0 ${count}\n0000000000 65535 f \n${offsets.slice(1).map(n => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const output = new Uint8Array(length);
  let cursor = 0;
  for (const chunk of chunks) { output.set(chunk, cursor); cursor += chunk.length; }
  return output;
}

/**
 * Generates a clean A4 PDF locally in the browser:
 * - Uses crisp, selectable vector PDF text when all characters fit WinAnsi (most Western/Latin reports).
 * - Automatically falls back to high-resolution canvas rendering when non-WinAnsi Unicode scripts (CJK, Arabic, etc.) are present.
 */
export async function reportPdf(rows: ReportRow[]): Promise<Blob> {
  if (canEncodeWinAnsi(rows)) {
    const bytes = buildVectorPdfBytes(rows);
    return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  }
  await document.fonts.ready;
  const width = 1190, height = 1684, margin = 84, bottom = 1540;
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d'); if (!context) throw Error('PDF rendering is unavailable in this browser.');
  const ctx: CanvasRenderingContext2D = context;
  const pages: Uint8Array[] = []; let y = 0;
  const start = () => { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height); ctx.fillStyle = '#6d28d9'; ctx.fillRect(margin, 66, 56, 6); y = 112; };
  const finish = () => {
    ctx.font = '20px Arial, sans-serif'; ctx.fillStyle = '#475569'; ctx.fillText(`ThreeMelo  •  Page ${pages.length + 1}`, margin, 1600);
    pages.push(Uint8Array.from(atob(canvas.toDataURL('image/jpeg', 0.94).split(',')[1]), c => c.charCodeAt(0)));
  };
  function lines(text: string, available: number): string[] {
    const out: string[] = [];
    for (const paragraph of text.split(/\r?\n/)) {
      let line = '';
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
  pages.forEach((bytes, i) => {
    const id = 3 + i * 3, commands = 'q 595 0 0 842 0 0 cm /Im0 Do Q\n';
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`);
    object(id + 1, [`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`, bytes, '\nendstream']);
    object(id + 2, `<< /Length ${commands.length} >>\nstream\n${commands}endstream`);
  });
  const xref = length, count = 3 + pages.length * 3;
  push(`xref\n0 ${count}\n0000000000 65535 f \n${offsets.slice(1).map(n => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const output = new Uint8Array(length); let cursor = 0; for (const chunk of chunks) { output.set(chunk, cursor); cursor += chunk.length; }
  return new Blob([output], { type: 'application/pdf' });
}
