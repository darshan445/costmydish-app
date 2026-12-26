/**
 * Reads the text of a small .xlsx or .csv file in the browser: nothing is uploaded and no library is needed.
 * Only what the recipe costing template uses: cell text, numbers and results of formulas. Never runs anything from the file.
 */
export const MAX_SHEET_FILE_BYTES = 2 * 1024 * 1024;
const MAX_PART_BYTES = 8 * 1024 * 1024;
const MAX_SHEETS = 40;
const MAX_ROWS = 2000;
const MAX_COLUMNS = 40;

/** error.code: 'not_a_sheet' (old .xls, a PDF, a damaged file), 'too_big' or 'protected'. */
function fail(code) {
  return Object.assign(new Error(code), { code });
}

async function inflate(bytes) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_PART_BYTES) { await reader.cancel(); throw fail('too_big'); }
    chunks.push(value);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

/** Map of file name → function returning its text. */
function readZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw fail('not_a_sheet');
  const files = new Map();
  let at = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i -= 1) {
    if (view.getUint32(at, true) !== 0x02014b50) throw fail('not_a_sheet');
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    const local = view.getUint32(at + 42, true);
    files.set(name, async () => {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const packed = bytes.subarray(start, start + size);
      return new TextDecoder().decode(method === 0 ? packed : await inflate(packed));
    });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return files;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (text) => text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, number, name) => (
  name ? ENTITIES[name.toLowerCase()] ?? all : String.fromCodePoint(Math.min(parseInt(hex ?? number, hex ? 16 : 10) || 32, 0x10ffff))
));
const attribute = (tag, name) => decode(tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1] ?? '');
/** Text of every <t> except phonetic guides. */
const textOf = (xml) => [...xml.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((match) => decode(match[1])).join('');
const columnOf = (reference) => [...reference.replace(/\d+$/, '')].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;
/** 0.30000000000000004 → "0.3" */
const numberText = (value) => (Number.isFinite(Number(value)) && value !== '' ? String(Number(Number(value).toPrecision(12))) : value);

function readRows(xml, shared) {
  const rows = [];
  for (const row of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const index = Number(attribute(row[1], 'r')) - 1 || rows.length;
    if (index >= MAX_ROWS) break;
    const cells = [];
    for (const cell of (row[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const reference = attribute(cell[1], 'r');
      const column = reference ? columnOf(reference) : cells.length;
      if (column < 0 || column >= MAX_COLUMNS) continue;
      const type = attribute(cell[1], 't');
      const value = decode((cell[2] ?? '').match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/)?.[1] ?? '');
      cells[column] = type === 'inlineStr' ? textOf(cell[2] ?? '') : type === 's' ? shared[Number(value)] ?? '' : type === 'str' || type === 'b' || type === 'e' ? value : numberText(value);
    }
    while (rows.length < index) rows.push([]);
    rows.push(Array.from(cells, (cell) => String(cell ?? '').replace(/\s+/g, ' ').trim()));
  }
  return rows;
}

function readCsv(text) {
  const firstLine = text.split('\n', 1)[0];
  const separator = [',', ';', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows = [[]];
  let cell = '';
  let quoted = false;
  const source = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { cell += '"'; i += 1; } else if (char === '"') quoted = false; else cell += char;
    } else if (char === '"' && cell === '') quoted = true;
    else if (char === separator) { rows.at(-1).push(cell.trim()); cell = ''; } else if (char === '\n') {
      rows.at(-1).push(cell.trim());
      cell = '';
      if (rows.length >= MAX_ROWS) return rows;
      rows.push([]);
    } else cell += char;
  }
  rows.at(-1).push(cell.trim());
  return rows.map((row) => row.slice(0, MAX_COLUMNS).map((value) => value.replace(/\s+/g, ' ')));
}

/** The text of a .csv: UTF-8, or what older Excel versions save ("CSV" in Windows letters, "Unicode Text" in UTF-16). */
function decodeText(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** Rows copied from Excel or Google Sheets and pasted as text. */
export const readPastedRows = (text) => readCsv(String(text ?? ''));

/** [{ name, rows: string[][] }] of the visible sheets. Throws an error with a code, see fail(). */
export async function readSheetFile(bytes, fileName = '') {
  if (bytes.length > MAX_SHEET_FILE_BYTES) throw fail('too_big');
  // Old .xls files and password-protected workbooks share this signature
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw fail(/\.xlsx$/i.test(fileName) ? 'protected' : 'not_a_sheet');
  if (!(bytes[0] === 0x50 && bytes[1] === 0x4b)) {
    const wide = (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff);
    if (!/\.(csv|tsv|txt)$/i.test(fileName) || (!wide && bytes.includes(0))) throw fail('not_a_sheet');
    return [{ name: fileName.replace(/\.[^.]+$/, ''), rows: readCsv(decodeText(bytes)) }];
  }
  try {
    const files = readZip(bytes);
    const part = async (name) => (files.has(name) ? files.get(name)() : '');
    const workbook = await part('xl/workbook.xml');
    const links = Object.fromEntries([...(await part('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\b([^>]*)>/g)].map((match) => [attribute(match[1], 'Id'), attribute(match[1], 'Target')]));
    const shared = [...(await part('xl/sharedStrings.xml')).matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((match) => textOf(match[1] ?? ''));
    const sheets = [...workbook.matchAll(/<sheet\b([^>]*)>/g)].filter((match) => !/state="(hidden|veryHidden)"/.test(match[1])).slice(0, MAX_SHEETS);
    if (sheets.length === 0) throw fail('not_a_sheet');
    const result = [];
    for (const match of sheets) {
      const target = links[attribute(match[1], 'r:id')] ?? '';
      const xml = await part(target.startsWith('/') ? target.slice(1) : `xl/${target}`);
      result.push({ name: attribute(match[1], 'name'), rows: readRows(xml, shared) });
    }
    return result;
  } catch (error) {
    throw error.code ? error : fail('not_a_sheet');
  }
}
