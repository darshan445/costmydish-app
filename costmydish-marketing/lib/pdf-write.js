/** Writes a PDF file: pages with text, lines, filled boxes and pictures. Sizes are in points from the top left; no library is needed. */

const encoder = new TextEncoder();
const n = (value) => String(Number(value.toFixed(3)));
const hex = (value) => value.toString(16).padStart(4, '0');
/** Text in the file's own fields, such as the title: UTF-16, so every letter works. */
const field = (text) => `<feff${[...String(text)].map((char) => Array.from(char, (_, i) => hex(char.charCodeAt(i))).join('') || '').join('')}>`;

async function deflate(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
}

/** The curve of a rounded corner, as a part of its radius. */
const CURVE = 0.5523;

/** fonts: { regular, bold } from lib/pdf-font.js readFont. title: shown in the window of a PDF reader. */
export function createPdf({ title = '', fonts, date = new Date() }) {
  const pages = [];
  const images = [];
  const used = { regular: new Map(), bold: new Map() };

  /** scale: 0.9 draws everything a little smaller, on a page that is that much bigger to draw on. */
  function addPage(width, height, scale = 1) {
    const ops = scale === 1 ? [] : [`${n(scale)} 0 0 ${n(scale)} 0 0 cm`];
    const page = { width, height, ops, pictures: new Set() };
    pages.push(page);
    const y = (value) => n(height / scale - value);
    const color = ([r, g, b], operator) => `${n(r)} ${n(g)} ${n(b)} ${operator}`;
    const outline = ({ x, y: top, width: w, height: h, radius = 0 }) => {
      const r = Math.min(radius, w / 2, h / 2);
      if (r < 0.1) return `${n(x)} ${y(top + h)} ${n(w)} ${n(h)} re`;
      const k = r * (1 - CURVE);
      const [right, bottom] = [x + w, top + h];
      return [`${n(x + r)} ${y(top)} m`, `${n(right - r)} ${y(top)} l`, `${n(right - k)} ${y(top)} ${n(right)} ${y(top + k)} ${n(right)} ${y(top + r)} c`,
        `${n(right)} ${y(bottom - r)} l`, `${n(right)} ${y(bottom - k)} ${n(right - k)} ${y(bottom)} ${n(right - r)} ${y(bottom)} c`,
        `${n(x + r)} ${y(bottom)} l`, `${n(x + k)} ${y(bottom)} ${n(x)} ${y(bottom - k)} ${n(x)} ${y(bottom - r)} c`,
        `${n(x)} ${y(top + r)} l`, `${n(x)} ${y(top + k)} ${n(x + k)} ${y(top)} ${n(x + r)} ${y(top)} c h`].join(' ');
    };
    return {
      /** Only what is inside this box shows, until free() is called. */
      clip: (box) => ops.push(`q ${outline(box)} W n`),
      free: () => ops.push('Q'),
      fill: (box, fill) => ops.push(`${color(fill, 'rg')} ${outline(box)} f`),
      frame: (box, line, thickness) => ops.push(`${color(line, 'RG')} ${n(thickness)} w ${outline(box)} S`),
      line: (x1, y1, x2, y2, line, thickness, dash = null) => ops.push(`${color(line, 'RG')} ${n(thickness)} w ${dash ? `[${dash.map(n).join(' ')}] 0 d ` : ''}${n(x1)} ${y(y1)} m ${n(x2)} ${y(y2)} l S${dash ? ' [] 0 d' : ''}`),
      /** baseline: where the letters stand. stretch: 1.02 is 2% wider. slant: for italics. spacing: extra points after every letter. */
      text({ text, x, baseline, size, bold = false, fill = [0, 0, 0], stretch = 1, slant = false, spacing = 0 }) {
        const name = bold ? 'bold' : 'regular';
        const codes = [...text].map((char) => {
          const glyph = fonts[name].glyphOf(char.codePointAt(0));
          used[name].set(glyph, char);
          return hex(glyph);
        });
        ops.push(`BT ${color(fill, 'rg')} /${bold ? 'B' : 'R'} ${n(size)} Tf ${n(spacing)} Tc ${n(stretch)} 0 ${slant ? '0.21' : '0'} 1 ${n(x)} ${y(baseline)} Tm <${codes.join('')}> Tj ET`);
      },
      image(picture, { x, y: top, width: w, height: h }) {
        let index = images.indexOf(picture);
        if (index < 0) index = images.push(picture) - 1;
        page.pictures.add(index);
        ops.push(`q ${n(w)} 0 0 ${n(h)} ${n(x)} ${y(top + h)} cm /I${index} Do Q`);
      },
    };
  }

  /** The file as bytes. */
  async function save() {
    const objects = [];
    const add = (body) => objects.push(body);
    const stream = async (dictionary, data, { packed = false } = {}) => {
      const small = packed ? null : await deflate(data);
      return { head: `<<${dictionary}${small ? '/Filter/FlateDecode' : ''}/Length ${(small ?? data).length}>>`, data: small ?? data };
    };
    // 1 catalog, 2 page tree, 3 information, 4 fonts and pictures
    objects.length = 4;
    const resources = { fonts: [], pictures: [] };
    for (const [name, letter] of [['regular', 'R'], ['bold', 'B']]) {
      if (!used[name].size) continue;
      const font = fonts[name];
      const glyphs = [...used[name].keys()].sort((a, b) => a - b);
      const title = `CMDPDF+Arimo${name === 'bold' ? '-Bold' : ''}`;
      const file = font.subset(glyphs);
      const fileId = add(await stream(`/Length1 ${file.length}`, file));
      const descriptor = add(`<</Type/FontDescriptor/FontName/${title}/Flags 32/FontBBox[${font.box.join(' ')}]/ItalicAngle 0/Ascent ${Math.round(font.ascent * 1000)}/Descent ${-Math.round(font.descent * 1000)}/CapHeight 716/StemV ${name === 'bold' ? 140 : 80}/FontFile2 ${fileId} 0 R>>`);
      const child = add(`<</Type/Font/Subtype/CIDFontType2/BaseFont/${title}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor ${descriptor} 0 R/DW 1000/CIDToGIDMap/Identity/W[${glyphs.map((glyph) => `${glyph}[${Math.round(font.widthOf(glyph) * 1000)}]`).join(' ')}]>>`);
      // So text can be found, selected and copied
      const lines = glyphs.filter(Boolean).map((glyph) => `<${hex(glyph)}> <${Array.from(used[name].get(glyph), (_, i) => i).map((i) => hex(used[name].get(glyph).charCodeAt(i))).join('')}>`);
      const blocks = Array.from({ length: Math.ceil(lines.length / 100) }, (_, i) => lines.slice(i * 100, i * 100 + 100)).map((block) => `${block.length} beginbfchar\n${block.join('\n')}\nendbfchar`);
      const names = add(await stream('', encoder.encode(`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo <</Registry (Adobe) /Ordering (UCS) /Supplement 0>> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <ffff>\nendcodespacerange\n${blocks.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`)));
      resources.fonts.push(`/${letter} ${add(`<</Type/Font/Subtype/Type0/BaseFont/${title}/Encoding/Identity-H/DescendantFonts[${child} 0 R]/ToUnicode ${names} 0 R>>`)} 0 R`);
    }
    for (const [index, picture] of images.entries()) {
      const mask = picture.alpha ? add(await stream(`/Type/XObject/Subtype/Image/Width ${picture.width}/Height ${picture.height}/ColorSpace/DeviceGray/BitsPerComponent 8`, picture.alpha)) : null;
      const kind = `/Type/XObject/Subtype/Image/Width ${picture.width}/Height ${picture.height}/ColorSpace/DeviceRGB/BitsPerComponent 8${mask ? `/SMask ${mask} 0 R` : ''}`;
      resources.pictures.push(`/I${index} ${add(picture.jpeg ? await stream(`${kind}/Filter/DCTDecode`, picture.jpeg, { packed: true }) : await stream(kind, picture.rgb))} 0 R`);
    }
    const kids = [];
    for (const page of pages) {
      const content = add(await stream('', encoder.encode(page.ops.join('\n'))));
      kids.push(add(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${n(page.width)} ${n(page.height)}]/Resources 4 0 R/Contents ${content} 0 R>>`));
    }
    // PrintScaling: a sheet of labels has to print at its real size
    objects[0] = '<</Type/Catalog/Pages 2 0 R/Lang(en)/ViewerPreferences<</DisplayDocTitle true/PrintScaling/None>>>>';
    objects[1] = `<</Type/Pages/Count ${kids.length}/Kids[${kids.map((id) => `${id} 0 R`).join(' ')}]>>`;
    objects[2] = `<</Title${field(title)}/Producer(CostMyDish)/Creator(costmydish.com)/CreationDate(D:${date.toISOString().replace(/\D/g, '').slice(0, 14)}Z)>>`;
    objects[3] = `<</Font<<${resources.fonts.join('')}>>/XObject<<${resources.pictures.join('')}>>>>`;

    const chunks = [];
    let size = 0;
    const write = (data) => { const bytes = typeof data === 'string' ? encoder.encode(data) : data; chunks.push(bytes); size += bytes.length; };
    write('%PDF-1.7\n');
    write(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    const places = objects.map((object, index) => {
      const at = size;
      write(`${index + 1} 0 obj\n`);
      if (typeof object === 'string') write(object);
      else { write(`${object.head}\nstream\n`); write(object.data); write('\nendstream'); }
      write('\nendobj\n');
      return at;
    });
    const table = size;
    write(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${places.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${objects.length + 1}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${table}\n%%EOF\n`);
    const file = new Uint8Array(size);
    chunks.reduce((at, bytes) => { file.set(bytes, at); return at + bytes.length; }, 0);
    return file;
  }

  return { addPage, save, pageCount: () => pages.length };
}
