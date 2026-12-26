'use client';

/**
 * Makes a real PDF file of a page built by lib/print-doc.js: the browser lays it out in a hidden frame, and every line of text, border,
 * box and picture is then written at the same place. So the PDF is what the print window would give, on any phone or computer,
 * with text that can be found and copied. Everything happens in this browser: nothing is sent anywhere.
 */
import { readFont } from './pdf-font.js';
import { createPdf } from './pdf-write.js';

const PT = 0.75; // points in a CSS pixel
const FAMILY = 'CostMyDish PDF';
const PAPERS = { letter: [612, 792], a4: [595.28, 841.89] };
const UNITS = { mm: 72 / 25.4, cm: 720 / 25.4, in: 72, pt: 1, px: PT };
const points = (text) => { const match = String(text).match(/^(-?[\d.]+)(mm|cm|in|pt|px)?$/); return match ? Number(match[1]) * (UNITS[match[2]] ?? 1) : 0; };

/** Size and margin in points from the page's own @page rule. paper: 'letter' or 'a4', for a page that leaves the size to the printer. */
export function pageSetup(html, paper = 'letter') {
  const rule = html.match(/@page\s*\{([^}]*)\}/)?.[1] ?? '';
  const size = rule.match(/size:\s*([^;]+)/)?.[1].trim().toLowerCase() ?? 'auto';
  const [width, height] = PAPERS[size] ?? (/^[\d.]/.test(size) ? size.split(/\s+/).map(points) : PAPERS[paper] ?? PAPERS.letter);
  const [top = 0, right = top, bottom = top, left = right] = (rule.match(/margin:\s*([^;]+)/)?.[1].trim().split(/\s+/) ?? []).map(points);
  return { width, height, top, right, bottom, left };
}

/**
 * Where the pages end. solid: [top, bottom] of what may not be cut, forced: places where a new page has to start,
 * headHeight(top): room a table's header takes when it is repeated on a page that starts at `top`.
 */
export function pageBreaks({ height, room, solid = [], forced = [], headHeight = () => 0 }) {
  const parts = [...solid].filter(([top, bottom]) => bottom - top < room).sort((a, b) => a[0] - b[0]);
  const stops = [...forced].sort((a, b) => a - b);
  const pages = [];
  for (let top = 0; top < height - 0.5 && pages.length < 2000;) {
    const limit = top + room - headHeight(top);
    const stop = stops.find((at) => at > top + 0.5 && at <= limit + 1);
    let end = stop ?? Math.min(height, limit);
    if (stop == null && end < height) {
      for (let cut = true; cut;) {
        const over = parts.find(([from, to]) => from < end - 0.25 && to > end + 0.25 && from > top + 0.5);
        cut = Boolean(over);
        if (over) end = over[0];
      }
    }
    pages.push([top, end]);
    top = end;
  }
  return pages.length ? pages : [[0, height]];
}

/** The longest part between two forced breaks that is too long for a page, but fits when it is made smaller. 0: none. */
export function longestToFit({ height, room, forced = [], smallest }) {
  const stops = [0, ...[...forced].sort((a, b) => a - b), height];
  return Math.max(0, ...stops.slice(1).map((at, i) => at - stops[i]).filter((length) => length > room && length * smallest <= room));
}

// ---- Fonts ----

let loading = null;
/** The two font files, once per visit: the frame measures with them and the PDF carries them, so both are the same. */
function loadFonts() {
  loading ??= Promise.all(['regular', 'bold'].map(async (name) => {
    const response = await fetch(`/fonts/arimo-${name}.ttf`);
    if (!response.ok) throw new Error('font');
    const data = await response.arrayBuffer();
    return { data, font: readFont(data) };
  })).then(([regular, bold]) => ({ regular, bold }), (error) => { loading = null; throw error; });
  return loading;
}

// ---- Reading the frame ----

const parseColor = (text) => {
  const [r = 0, g = 0, b = 0, a = 1] = (text.match(/[\d.]+/g) ?? []).map(Number);
  // Paper is white, so a see-through color is mixed with it
  return a === 0 ? null : [r, g, b].map((value) => (value * a + 255 * (1 - a)) / 255);
};
const isBlank = (text) => !/[^\s\u200b]/.test(text);

/** The lines a text node takes: [{ text, rect }], each on one line and without spaces at its ends. */
function textLines(node, range) {
  const all = node.data;
  const rectOf = (from, to) => { range.setStart(node, from); range.setEnd(node, to); return range.getClientRects(); };
  const lines = [];
  const push = (from, to) => {
    const rects = rectOf(from, to);
    if (!rects.length) return;
    // A word broken over lines: letter by letter
    if (rects.length > 1 && Math.abs(rects[0].top - rects[rects.length - 1].top) > 1) {
      for (let i = from; i < to;) { const next = i + (all.codePointAt(i) > 0xffff ? 2 : 1); push(i, next); i = next; }
      return;
    }
    const rect = { left: Math.min(...Array.from(rects, (item) => item.left)), right: Math.max(...Array.from(rects, (item) => item.right)), top: rects[0].top, bottom: rects[0].bottom };
    if (rect.right - rect.left < 0.01) return;
    const last = lines.at(-1);
    if (last && Math.abs(last.rect.top - rect.top) < 1 && rect.left >= last.rect.right - 1) {
      last.text += `${from > last.to ? ' ' : ''}${all.slice(from, to)}`;
      last.rect.right = rect.right;
      last.to = to;
    } else lines.push({ text: all.slice(from, to), rect, from, to });
  };
  const words = [...all.matchAll(/[^\s\u200b]+/g)];
  if (!words.length) return [];
  const [from, to] = [words[0].index, words.at(-1).index + words.at(-1)[0].length];
  const rects = rectOf(from, to);
  if (rects.length === 1) return [{ text: all.slice(from, to).replace(/\s+/g, ' '), rect: rects[0] }];
  words.forEach((word) => push(word.index, word.index + word[0].length));
  return lines;
}

const canvasOf = (doc, width, height) => Object.assign(doc.createElement('canvas'), { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) });

/** A canvas as a picture for the PDF, with its see-through parts. */
function pixels(canvas) {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
  const rgb = new Uint8Array(width * height * 3);
  const alpha = new Uint8Array(width * height);
  let clear = false;
  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
    rgb[j] = data[i]; rgb[j + 1] = data[i + 1]; rgb[j + 2] = data[i + 2];
    alpha[i / 4] = data[i + 3];
    if (data[i + 3] < 255) clear = true;
  }
  return { width, height, rgb, alpha: clear ? alpha : null };
}

/** The picture of an <img> at 300 dots an inch, cut the way object-fit: cover does. */
function pictureOf(img, rect, cover) {
  const scale = Math.min(300 / 96, img.naturalWidth / rect.width);
  const canvas = canvasOf(img.ownerDocument, rect.width * scale, rect.height * scale);
  const context = canvas.getContext('2d');
  const fit = cover ? Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight) : null;
  const [w, h] = fit ? [img.naturalWidth * fit, img.naturalHeight * fit] : [canvas.width, canvas.height];
  const photo = img.src.startsWith('data:image/jpeg');
  context.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  if (!photo) return pixels(canvas);
  const text = atob(canvas.toDataURL('image/jpeg', 0.88).split(',')[1]);
  return { width: canvas.width, height: canvas.height, jpeg: Uint8Array.from(text, (char) => char.charCodeAt(0)) };
}

/** Everything on the page as things to draw, in points from the top left of the content, plus where a page may not end. */
function readPage(doc, fonts) {
  const view = doc.defaultView;
  const range = doc.createRange();
  const back = [];
  const lines = [];
  const front = [];
  const solid = [];
  const forced = [];
  const tables = [];
  const at = (rect) => ({ x: (rect.left + view.scrollX) * PT, y: (rect.top + view.scrollY) * PT, width: (rect.right - rect.left) * PT, height: (rect.bottom - rect.top) * PT });
  // The box of the nearest element that hides what is outside it, such as a label
  let hidden = null;
  const put = (list, item, box) => {
    if (!hidden || (box.y >= hidden.y - 0.5 && box.y + box.height <= hidden.y + hidden.height + 0.5)) { list.push(item); return; }
    if (box.y > hidden.y + hidden.height || box.y + box.height < hidden.y) return;
    const window = hidden;
    list.push({ ...item, bottom: Math.min(item.bottom, window.y + window.height), draw: (page, dx, dy) => { page.clip({ ...window, x: window.x + dx, y: window.y + dy }); item.draw(page, dx, dy); page.free(); } });
  };
  const add = (list, box, draw) => put(list, { top: box.y, bottom: box.y + box.height, whole: list === front, draw }, box);

  function drawText(text, rect, style) {
    const size = parseFloat(style.fontSize);
    const bold = Number(style.fontWeight) >= 600;
    const { font } = fonts[bold ? 'bold' : 'regular'];
    const fill = parseColor(style.color) ?? [0, 0, 0];
    const slant = style.fontStyle !== 'normal';
    const spacing = parseFloat(style.letterSpacing) || 0;
    const shown = style.textTransform === 'uppercase' ? text.toUpperCase() : text;
    const box = at(rect);
    const middle = (font.ascent + font.descent) * size;
    const baseline = box.y + (((rect.bottom - rect.top) - middle) / 2 + font.ascent * size) * PT;
    const has = (word) => [...word].every((char) => font.glyphOf(char.codePointAt(0)));
    const width = (part) => [...part].reduce((sum, char) => sum + font.widthOf(font.glyphOf(char.codePointAt(0))) * size + spacing, 0);
    if (has(shown)) {
      const natural = width(shown);
      const stretch = natural > 0 ? (rect.right - rect.left) / natural : 1;
      add(front, box, (page, dx, dy) => page.text({ text: shown, x: box.x + dx, baseline: baseline + dy, size: size * PT, bold, fill, slant, spacing: spacing * PT, stretch: Math.abs(stretch - 1) < 0.004 ? 1 : stretch }));
      if (style.textDecorationLine.includes('line-through')) add(front, box, (page, dx, dy) => page.line(box.x + dx, baseline - size * PT * 0.3 + dy, box.x + box.width + dx, baseline - size * PT * 0.3 + dy, fill, 0.6));
      return;
    }
    if (/^☐+$/.test(shown)) {
      const side = size * 0.72 * PT;
      add(front, box, (page, dx, dy) => page.frame({ x: box.x + dx + 0.5, y: baseline - side + dy + 0.4, width: side, height: side }, fill, 0.8));
      return;
    }
    // Letters the font doesn't have (Hindi, Chinese, emoji): drawn by the browser, as a sharp picture
    const scale = 4;
    const canvas = canvasOf(doc, (rect.right - rect.left + 2) * scale, (rect.bottom - rect.top) * scale);
    const context = canvas.getContext('2d');
    context.scale(scale, scale);
    context.font = `${slant ? 'italic ' : ''}${bold ? 'bold ' : ''}${size}px "${FAMILY}", Arial, sans-serif`;
    context.fillStyle = style.color;
    context.fillText(shown, 0, (baseline - box.y) / PT);
    const picture = pixels(canvas);
    add(front, box, (page, dx, dy) => page.image(picture, { x: box.x + dx, y: box.y + dy, width: canvas.width / scale * PT, height: canvas.height / scale * PT }));
  }

  /** One line of text, cut where the font misses a word, so the rest stays real text. */
  function lineOfText(node, { text, rect }, style) {
    solid.push([rect.top * PT, rect.bottom * PT]);
    const { font } = fonts[Number(style.fontWeight) >= 600 ? 'bold' : 'regular'];
    const has = (word) => [...word].every((char) => font.glyphOf(char.codePointAt(0)));
    if (has(text) || !text.includes(' ')) { drawText(text, rect, style); return; }
    for (const word of node.data.matchAll(/[^\s\u200b]+/g)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const [place] = range.getClientRects();
      if (place && Math.abs(place.top - rect.top) < size(style) && place.left >= rect.left - 1 && place.right <= rect.right + 1) drawText(word[0], place, style);
    }
  }
  const size = (style) => parseFloat(style.fontSize) * 0.6;

  function borders(rect, style, collapsed) {
    const sides = ['Top', 'Right', 'Bottom', 'Left'].map((side) => ({ width: style[`border${side}Style`] === 'none' || style[`border${side}Style`] === 'hidden' ? 0 : parseFloat(style[`border${side}Width`]), color: parseColor(style[`border${side}Color`]), dash: ['dashed', 'dotted'].includes(style[`border${side}Style`]) }));
    if (!sides.some(({ width, color }) => width && color)) return;
    const radius = parseFloat(style.borderTopLeftRadius) || 0;
    const box = at(rect);
    const same = sides.every((side) => side.width === sides[0].width && String(side.color) === String(sides[0].color) && !side.dash);
    if (same && !collapsed) {
      const line = sides[0].width * PT;
      add(lines, box, (page, dx, dy) => page.frame({ x: box.x + dx + line / 2, y: box.y + dy + line / 2, width: box.width - line, height: box.height - line, radius: Math.max(0, (style.borderTopLeftRadius.endsWith('%') ? Math.min(box.width, box.height) / 2 : radius * PT) - line / 2) }, sides[0].color, line));
      return;
    }
    sides.forEach(({ width, color, dash }, index) => {
      if (!width || !color) return;
      const line = width * PT;
      // Cells that share a border: half of it is in each
      const inset = collapsed ? 0 : line / 2;
      const [x1, y1, x2, y2] = [
        [box.x, box.y + inset, box.x + box.width, box.y + inset], [box.x + box.width - inset, box.y, box.x + box.width - inset, box.y + box.height],
        [box.x, box.y + box.height - inset, box.x + box.width, box.y + box.height - inset], [box.x + inset, box.y, box.x + inset, box.y + box.height],
      ][index];
      put(lines, { shared: collapsed, top: Math.min(y1, y2) - line / 2, bottom: Math.max(y1, y2) + line / 2, draw: (page, dx, dy) => page.line(x1 + dx, y1 + dy, x2 + dx, y2 + dy, color, line, dash ? [line * 3, line * 2] : null) }, { y: Math.min(y1, y2), height: Math.abs(y2 - y1) });
    });
  }

  function marker(li, style) {
    if (style.display !== 'list-item' || style.listStyleType === 'none') return;
    const range2 = doc.createRange();
    range2.selectNodeContents(li);
    const first = range2.getClientRects()[0];
    if (!first) return;
    const em = parseFloat(style.fontSize);
    const left = li.getBoundingClientRect().left;
    const mid = (first.top + first.bottom) / 2;
    if (style.listStyleType === 'decimal') {
      const number = `${[...li.parentElement.children].filter((item) => item.tagName === 'LI').indexOf(li) + 1}.`;
      const { font } = fonts.regular;
      const width = [...number].reduce((sum, char) => sum + font.widthOf(font.glyphOf(char.codePointAt(0))) * em, 0);
      const right = left - em * 0.3;
      const half = ((font.ascent + font.descent) * em) / 2;
      drawText(number, { left: right - width, right, top: first.top, bottom: first.top + half * 2 }, { ...pick(style), fontWeight: '400', fontStyle: 'normal' });
      return;
    }
    const dot = em * 0.32;
    const box = at({ left: left - em * 0.85, right: left - em * 0.85 + dot, top: mid - dot / 2, bottom: mid + dot / 2 });
    add(front, box, (page, dx, dy) => page.fill({ ...box, x: box.x + dx, y: box.y + dy, radius: box.width / 2 }, parseColor(style.color) ?? [0, 0, 0]));
  }
  const pick = ({ fontSize, color, letterSpacing, textTransform, textDecorationLine }) => ({ fontSize, color, letterSpacing, textTransform, textDecorationLine });

  /** The wide "Nutrition Facts": text stretched to a width. Any other drawing isn't used on paper. */
  function drawing(svg) {
    const factor = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
    const place = svg.getBoundingClientRect();
    solid.push([place.top * PT, place.bottom * PT]);
    for (const text of svg.querySelectorAll('text')) {
      const letters = Number(text.getAttribute('font-size')) * factor;
      const wide = Number(text.getAttribute('textLength')) * factor;
      const { font } = fonts.bold;
      const natural = [...text.textContent].reduce((sum, char) => sum + font.widthOf(font.glyphOf(char.codePointAt(0))) * letters, 0);
      const [x, baseline] = [(place.left + Number(text.getAttribute('x')) * factor) * PT, (place.top + Number(text.getAttribute('y')) * factor) * PT];
      add(front, at(place), (page, dx, dy) => page.text({ text: text.textContent, x: x + dx, baseline: baseline + dy, size: letters * PT, bold: true, stretch: wide / natural }));
    }
  }

  function walk(element) {
    const style = view.getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') return;
    const rect = element.getBoundingClientRect();
    if (element.tagName.toLowerCase() === 'svg') { drawing(element); return; }
    const fill = parseColor(style.backgroundColor);
    const box = at(rect);
    const radius = style.borderTopLeftRadius.endsWith('%') ? Math.min(box.width, box.height) / 2 : (parseFloat(style.borderTopLeftRadius) || 0) * PT;
    if (fill && rect.width && rect.height && fill.some((value) => value < 1)) add(back, box, (page, dx, dy) => page.fill({ ...box, x: box.x + dx, y: box.y + dy, radius }, fill));
    const cell = element.tagName === 'TD' || element.tagName === 'TH';
    borders(rect, style, cell && style.borderCollapse === 'collapse');

    if (style.breakInside === 'avoid' || element.tagName === 'TR' || element.tagName === 'IMG') solid.push([box.y, box.y + box.height]);
    if (style.breakAfter === 'page') forced.push(box.y + box.height);
    if (style.breakBefore === 'page') forced.push(box.y);
    if (style.breakAfter === 'avoid' || /^H[1-3]$/.test(element.tagName)) {
      const next = element.nextElementSibling?.getBoundingClientRect();
      // A heading stays with the start of what it is about
      if (next?.height) solid.push([box.y, at(next).y + Math.min(at(next).height, 48)]);
    }
    if (element.tagName === 'IMG') {
      if (!element.naturalWidth || !rect.width || !rect.height) return;
      const picture = pictureOf(element, rect, style.objectFit === 'cover');
      add(front, box, (page, dx, dy) => {
        const place = { ...box, x: box.x + dx, y: box.y + dy };
        if (radius) page.clip({ ...place, radius });
        page.image(picture, place);
        if (radius) page.free();
      });
      return;
    }
    marker(element, style);
    const head = element.tagName === 'TABLE' ? element.tHead?.getBoundingClientRect() : null;
    if (head?.height) tables.push({ top: at(head).y, start: at(head).y + at(head).height, end: box.y + box.height, height: at(head).height });
    const outer = hidden;
    if (style.overflowY === 'hidden' && element !== doc.body) hidden = box;
    for (const child of element.childNodes) {
      if (child.nodeType === 1) walk(child);
      else if (child.nodeType === 3 && !isBlank(child.data)) textLines(child, range).forEach((line) => lineOfText(child, line, style));
    }
    hidden = outer;
  }
  walk(doc.body);
  const items = [...back, ...lines, ...front];
  return { items, solid, forced, tables, height: items.reduce((most, item) => Math.max(most, item.bottom), 0) };
}

/** The document in a frame nobody sees, laid out as wide as the paper has room for. */
async function openFrame(html, setup, fonts, scale = 1) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  const wide = (setup.width - setup.left - setup.right) / PT / scale;
  Object.assign(frame.style, { position: 'fixed', left: '-20000px', top: '0', width: `${wide}px`, height: `${setup.height / PT}px`, border: '0', visibility: 'hidden' });
  await new Promise((resolve) => {
    frame.onload = resolve;
    frame.srcdoc = html.replace(/@media print/g, '@media all').replace('</head>', `<style>*,*::before,*::after{font-family:"${FAMILY}",Arial,sans-serif!important;font-kerning:none!important;font-variant-ligatures:none!important;-webkit-text-size-adjust:100%!important;text-size-adjust:100%!important}html{overflow:hidden}</style></head>`);
    document.body.appendChild(frame);
  });
  const doc = frame.contentDocument;
  const { FontFace } = frame.contentWindow;
  const faces = [['regular', '400'], ['bold', '700']].map(([name, weight]) => new FontFace(FAMILY, fonts[name].data.slice(0), { weight }));
  await Promise.all(faces.map((face) => face.load()));
  faces.forEach((face) => doc.fonts.add(face));
  await Promise.all([...doc.images].map((image) => image.decode().catch(() => {})));
  // One spelling of every letter, so an accent never stands on its own
  const texts = doc.createTreeWalker(doc.body, 4);
  while (texts.nextNode()) if (texts.currentNode.data !== texts.currentNode.data.normalize('NFC')) texts.currentNode.data = texts.currentNode.data.normalize('NFC');
  return frame;
}

/** html: from lib/print-doc.js. paper: 'letter' or 'a4', where the document doesn't say. → the PDF as a Blob. */
export async function htmlToPdf(html, { title = '', paper = 'letter' } = {}) {
  const fonts = await loadFonts();
  const setup = pageSetup(html, paper);
  async function draw(scale) {
    const frame = await openFrame(html, setup, fonts, scale);
    try {
      const { items, solid, forced, tables, height } = readPage(frame.contentDocument, fonts);
      const room = (setup.height - setup.top - setup.bottom) / scale;
      const smallest = Number(frame.contentDocument.documentElement.dataset.fit);
      // A part that is a little too long for one page: once more, just small enough
      const longest = scale === 1 && smallest ? longestToFit({ height, room, forced, smallest }) : 0;
      if (longest) return draw(Math.max(smallest, Math.floor((room / longest) * 100) / 100));
      const headOf = (top) => tables.find((table) => top > table.start + 0.5 && top < table.end - 0.5 && table.height < room / 4);
      const pages = pageBreaks({ height, room, solid, forced, headHeight: (top) => headOf(top)?.height ?? 0 });
      const pdf = createPdf({ title, fonts: { regular: fonts.regular.font, bold: fonts.bold.font } });
      for (const [top, end] of pages) {
        const page = pdf.addPage(setup.width, setup.height, scale);
        const head = headOf(top);
        const place = (from, to, dy) => {
          // Text and pictures go on the page their middle is on; boxes and lines on every page they touch
          const shown = items.filter((item) => (item.whole && item.bottom - item.top < to - from ? (item.top + item.bottom) / 2 >= from && (item.top + item.bottom) / 2 < to
            : item.bottom > from + (item.shared ? -0.2 : 0.05) && item.top < to + (item.shared ? 0.2 : -0.05)));
          page.clip({ x: 0, y: from + dy - 0.6, width: setup.width / scale, height: to - from + 1.2 });
          shown.forEach((item) => item.draw(page, setup.left / scale, dy));
          page.free();
        };
        if (head) place(head.top, head.start, setup.top / scale - head.top);
        place(top, end, setup.top / scale + (head?.height ?? 0) - top);
      }
      return new Blob([await pdf.save()], { type: 'application/pdf' });
    } finally {
      frame.remove();
    }
  }
  return draw(1);
}
