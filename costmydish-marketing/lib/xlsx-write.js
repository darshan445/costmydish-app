/**
 * Writes an Excel file with several sheets, without a library. Numbers stay numbers, so they can be added up and charted right away.
 * sheets: [{ name, columns: [[title, kind, width]], rows: [[value]] }] · kind: 'text' | 'money' (two decimals) | 'number' | 'date' (value: 'YYYY-MM-DD' or an ISO time). An empty value is an empty cell.
 */
const encoder = new TextEncoder();
const xml = (text) => String(text).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const STYLE = { text: 2, money: 3, number: 0, date: 4 };

const letters = (index) => (index < 26 ? '' : letters(Math.floor(index / 26) - 1)) + String.fromCharCode(65 + (index % 26));

function cell(value, kind, at) {
  if (value == null || value === '') return '';
  if (kind === 'date') {
    const time = Date.parse(`${String(value).slice(0, 10)}T00:00:00Z`);
    // Excel counts days from December 30, 1899
    return Number.isNaN(time) ? '' : `<c r="${at}" s="${STYLE.date}"><v>${Math.round(time / 86400000) + 25569}</v></c>`;
  }
  if (kind !== 'text') return Number.isFinite(Number(value)) ? `<c r="${at}" s="${STYLE[kind]}"><v>${Number(Number(value).toFixed(kind === 'money' ? 4 : 6))}</v></c>` : '';
  return `<c r="${at}" s="${STYLE.text}" t="inlineStr"><is><t xml:space="preserve">${xml(String(value).slice(0, 32000))}</t></is></c>`;
}

function sheetXml({ columns, rows }) {
  const last = letters(columns.length - 1);
  const lines = rows.map((row, index) => `<row r="${index + 2}">${columns.map(([, kind], i) => cell(row[i], kind, `${letters(i)}${index + 2}`)).join('')}</row>`);
  return `${HEAD}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columns.map(([, , width = 14], i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${columns.map(([title], i) => `<c r="${letters(i)}1" s="1" t="inlineStr"><is><t>${xml(title)}</t></is></c>`).join('')}</row>${lines.join('')}</sheetData><autoFilter ref="A1:${last}${rows.length + 1}"/></worksheet>`;
}

const STYLES = `${HEAD}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF5F0"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (bytes) => { let c = 0xffffffff; for (const byte of bytes) c = TABLE[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** files: [[path, text]] → a .zip as bytes. */
async function zip(files, date) {
  const parts = [];
  const central = [];
  let at = 0;
  const [day, time] = [((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(), (date.getHours() << 11) | (date.getMinutes() << 5)];
  const push = (bytes) => { parts.push(bytes); at += bytes.length; };
  for (const [path, text] of files) {
    const data = encoder.encode(text);
    const packed = typeof CompressionStream === 'undefined' ? data : new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    const name = encoder.encode(path);
    const start = at;
    const fields = [20, 0x0800, packed === data ? 0 : 8, time, day];
    const sizes = [crc32(data), packed.length, data.length];
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    fields.forEach((value, i) => local.setUint16(4 + i * 2, value, true));
    sizes.forEach((value, i) => local.setUint32(14 + i * 4, value, true));
    local.setUint16(26, name.length, true);
    [new Uint8Array(local.buffer), name, packed].forEach(push);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    [20, ...fields].forEach((value, i) => entry.setUint16(4 + i * 2, value, true));
    sizes.forEach((value, i) => entry.setUint32(16 + i * 4, value, true));
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, start, true);
    central.push(new Uint8Array(entry.buffer), name);
  }
  const start = at;
  central.forEach(push);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, at - start, true);
  end.setUint32(16, start, true);
  push(new Uint8Array(end.buffer));
  const file = new Uint8Array(at);
  parts.reduce((place, bytes) => { file.set(bytes, place); return place + bytes.length; }, 0);
  return file;
}

/** The workbook as bytes. */
export function writeXlsx(sheets, date = new Date()) {
  const files = [
    ['[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${HEAD}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map(({ name }, i) => `<sheet name="${xml(name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES],
    ...sheets.map((sheet, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sheet)]),
  ];
  return zip(files, date);
}
