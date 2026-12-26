/** Builds a complete page for printHtml (lib/download.js). Everything typed by the visitor goes through esc(). */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

/** Like esc, and keeps the visitor's line breaks. */
export function escLines(value) {
  return esc(value).replace(/\r?\n/g, '<br>');
}

const BASE_CSS = `
*{box-sizing:border-box}
body{margin:0;color:#111;font:12pt/1.4 Arial,Helvetica,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1{font-size:20pt;margin:0 0 4mm}h2{font-size:13pt;margin:6mm 0 2mm}
table{width:100%;border-collapse:collapse;font-size:10.5pt}th,td{border:1px solid #bbb;padding:1.6mm 2mm;text-align:left;vertical-align:top}
th{background:#eef5f0}.num{text-align:right;white-space:nowrap}.muted{color:#555;font-size:9.5pt}
tr{break-inside:avoid}.doc-logo{display:block;max-height:22mm;max-width:65mm;margin:0 0 3mm}`;

/** Her logo at the top of a page. logo: a data URL or nothing. */
export const logoHtml = (logo) => (logo ? `<img class="doc-logo" alt="" src="${esc(logo)}">` : '');

/** fit: 0.85 lets a PDF shrink to 85% when that keeps it on one page. */
export function printDocument({ title, body, css = '', page = 'size:auto;margin:14mm', fit }) {
  return `<!doctype html><html lang="en"${fit ? ` data-fit="${fit}"` : ''}><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{${page}}${BASE_CSS}${css}</style></head><body>${body}</body></html>`;
}
