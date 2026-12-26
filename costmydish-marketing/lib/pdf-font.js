/** Reads the parts of a TrueType font a PDF needs: which glyph a character is, how wide it is, and a copy with only the glyphs that are used. */

const tag = (view, at) => String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3));
const checksum = (bytes) => {
  let sum = 0;
  for (let i = 0; i < bytes.length; i += 4) sum = (sum + (((bytes[i] << 24) | ((bytes[i + 1] ?? 0) << 16) | ((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0)) >>> 0)) >>> 0;
  return sum;
};

/** Map of character code → glyph number, from a format 4 or 12 table. */
function readCmap(view, start) {
  const map = new Map();
  const count = view.getUint16(start + 2);
  const tables = Array.from({ length: count }, (_, i) => start + view.getUint32(start + 4 + i * 8 + 4));
  const at = tables.find((table) => view.getUint16(table) === 12) ?? tables.find((table) => view.getUint16(table) === 4);
  if (view.getUint16(at) === 12) {
    for (let i = 0; i < view.getUint32(at + 12); i += 1) {
      const group = at + 16 + i * 12;
      const first = view.getUint32(group);
      for (let code = first; code <= view.getUint32(group + 4); code += 1) map.set(code, view.getUint32(group + 8) + code - first);
    }
    return map;
  }
  const segments = view.getUint16(at + 6) / 2;
  const [ends, starts, deltas, offsets] = [at + 14, at + 16 + segments * 2, at + 16 + segments * 4, at + 16 + segments * 6];
  for (let i = 0; i < segments; i += 1) {
    const offset = view.getUint16(offsets + i * 2);
    for (let code = view.getUint16(starts + i * 2); code <= view.getUint16(ends + i * 2) && code !== 0xffff; code += 1) {
      const raw = offset ? view.getUint16(offsets + i * 2 + offset + (code - view.getUint16(starts + i * 2)) * 2) : code;
      const glyph = raw ? (raw + view.getUint16(deltas + i * 2)) & 0xffff : 0;
      if (glyph) map.set(code, glyph);
    }
  }
  return map;
}

/** buffer: ArrayBuffer of a .ttf. Sizes are parts of the text size (1 = the text size). */
export function readFont(buffer) {
  const view = new DataView(buffer);
  const tables = new Map(Array.from({ length: view.getUint16(4) }, (_, i) => {
    const at = 12 + i * 16;
    return [tag(view, at), { start: view.getUint32(at + 8), length: view.getUint32(at + 12) }];
  }));
  const at = (name) => tables.get(name).start;
  const bytes = (name) => new Uint8Array(buffer, at(name), tables.get(name).length);
  const em = view.getUint16(at('head') + 18);
  const glyphCount = view.getUint16(at('maxp') + 4);
  const metrics = view.getUint16(at('hhea') + 34);
  const longLoca = view.getInt16(at('head') + 50) === 1;
  const offsetOf = (glyph) => (longLoca ? view.getUint32(at('loca') + glyph * 4) : view.getUint16(at('loca') + glyph * 2) * 2);
  const glyphs = readCmap(view, at('cmap'));

  /** The glyphs a glyph is put together from, such as e and ´ in é. */
  function pieces(glyph) {
    const start = at('glyf') + offsetOf(glyph);
    if (offsetOf(glyph + 1) === offsetOf(glyph) || view.getInt16(start) >= 0) return [];
    const found = [];
    for (let from = start + 10; ;) {
      const flags = view.getUint16(from);
      found.push(view.getUint16(from + 2));
      from += 4 + (flags & 1 ? 4 : 2) + (flags & 8 ? 2 : flags & 0x40 ? 4 : flags & 0x80 ? 8 : 0);
      if (!(flags & 0x20)) return found;
    }
  }

  return {
    ascent: view.getInt16(at('hhea') + 4) / em,
    descent: -view.getInt16(at('hhea') + 6) / em,
    box: [36, 38, 40, 42].map((offset) => Math.round((view.getInt16(at('head') + offset) * 1000) / em)),
    /** The glyph of a character code, or 0 when the font doesn't have it. */
    glyphOf: (code) => glyphs.get(code) ?? 0,
    widthOf: (glyph) => view.getUint16(at('hmtx') + Math.min(glyph, metrics - 1) * 4) / em,
    /** The font file with only these glyphs drawn. Every glyph keeps its number, so nothing else has to change. */
    subset(used) {
      const keep = new Set([0]);
      const add = (glyph) => { if (!keep.has(glyph)) { keep.add(glyph); pieces(glyph).forEach(add); } };
      used.forEach(add);
      const loca = new Uint8Array((glyphCount + 1) * 4);
      const locaView = new DataView(loca.buffer);
      const parts = [];
      let size = 0;
      for (let glyph = 0; glyph < glyphCount; glyph += 1) {
        locaView.setUint32(glyph * 4, size);
        const [from, to] = [offsetOf(glyph), offsetOf(glyph + 1)];
        if (!keep.has(glyph) || to === from) continue;
        const padded = new Uint8Array(Math.ceil((to - from) / 4) * 4);
        padded.set(new Uint8Array(buffer, at('glyf') + from, to - from));
        parts.push(padded);
        size += padded.length;
      }
      locaView.setUint32(glyphCount * 4, size);
      const glyf = new Uint8Array(size);
      parts.reduce((offset, part) => { glyf.set(part, offset); return offset + part.length; }, 0);
      const head = bytes('head').slice();
      new DataView(head.buffer).setInt16(50, 1);
      new DataView(head.buffer).setUint32(8, 0);
      const list = [['glyf', glyf], ['head', head], ['hhea', bytes('hhea')], ['hmtx', bytes('hmtx')], ['loca', loca], ['maxp', bytes('maxp')]];
      const total = list.reduce((sum, [, data]) => sum + Math.ceil(data.length / 4) * 4, 12 + list.length * 16);
      const file = new Uint8Array(total);
      const out = new DataView(file.buffer);
      out.setUint32(0, 0x00010000);
      [list.length, 64, 2, list.length * 16 - 64].forEach((value, i) => out.setUint16(4 + i * 2, value));
      let place = 12 + list.length * 16;
      list.forEach(([name, data], i) => {
        const record = 12 + i * 16;
        [...name].forEach((char, k) => out.setUint8(record + k, char.charCodeAt(0)));
        out.setUint32(record + 4, checksum(data));
        out.setUint32(record + 8, place);
        out.setUint32(record + 12, data.length);
        file.set(data, place);
        place += Math.ceil(data.length / 4) * 4;
      });
      // The whole file has a checksum too, kept in the head table (the second one)
      out.setUint32(out.getUint32(12 + 16 + 8) + 8, (0xb1b0afba - checksum(file)) >>> 0);
      return file;
    },
  };
}
