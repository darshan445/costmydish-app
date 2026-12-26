import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { test } from 'node:test';
import { longestToFit, pageBreaks, pageSetup } from '../lib/html-pdf.js';
import { readFont } from '../lib/pdf-font.js';
import { createPdf } from '../lib/pdf-write.js';
import { printDocument } from '../lib/print-doc.js';

const load = (name) => { const file = readFileSync(new URL(`../public/fonts/arimo-${name}.ttf`, import.meta.url)); return readFont(file.buffer.slice(file.byteOffset, file.byteOffset + file.length)); };
const fonts = { regular: load('regular'), bold: load('bold') };

test('the font has the signs a kitchen and a shop need', () => {
  for (const char of 'A9½⅓⅔¼¾⅛$£€₹¥−×“”’…•→éüñłžΩЖ') assert.ok(fonts.regular.glyphOf(char.codePointAt(0)) > 0 && fonts.bold.glyphOf(char.codePointAt(0)) > 0, char);
  assert.equal(fonts.regular.glyphOf('क'.codePointAt(0)), 0);
  // As wide as Arial, so a page breaks where it did before
  assert.ok(Math.abs(fonts.regular.widthOf(fonts.regular.glyphOf(65)) - 0.667) < 0.001);
  // é is made of two pieces; both have to be in the small copy, and the rest not
  const small = fonts.regular.subset([fonts.regular.glyphOf('é'.codePointAt(0))]);
  assert.ok(small.length < 40000 && small.length > 5000);
});

test('a PDF has its pages, its text to copy, and a place for every object', async () => {
  const pdf = createPdf({ title: 'Quote 5 – Zoë', fonts, date: new Date('2026-12-26T10:00:00Z') });
  const page = pdf.addPage(612, 792);
  page.text({ text: 'Café ₹5', x: 72, baseline: 100, size: 12 });
  page.image({ width: 1, height: 1, rgb: new Uint8Array([255, 0, 0]), alpha: new Uint8Array([128]) }, { x: 10, y: 10, width: 20, height: 20 });
  pdf.addPage(288, 432, 0.9).frame({ x: 0, y: 0, width: 100, height: 50, radius: 5 }, [0, 0, 0], 1);
  const bytes = Buffer.from(await pdf.save());
  const text = bytes.toString('latin1');
  assert.ok(text.startsWith('%PDF-1.7') && text.trimEnd().endsWith('%%EOF'));
  assert.match(text, /\/Count 2\/Kids/);
  assert.match(text, /MediaBox\[0 0 288 432\]/);
  assert.match(text, /PrintScaling\/None/);
  // Every place in the table points at its object
  const table = Number(text.match(/startxref\n(\d+)/)[1]);
  const places = [...text.slice(table).matchAll(/^(\d{10}) 00000 n/gm)].map((match) => Number(match[1]));
  places.forEach((place, index) => assert.ok(text.startsWith(`${index + 1} 0 obj`, place), `object ${index + 1}`));
  const streams = [...text.matchAll(/FlateDecode\/Length (\d+)>>\nstream\n/g)].map((match) => inflateSync(bytes.subarray(match.index + match[0].length, match.index + match[0].length + Number(match[1]))).toString('latin1'));
  assert.ok(streams.some((stream) => stream.includes('<20b9>') && stream.includes('<00e9>')), 'the letters behind the glyphs');
  assert.ok(streams.some((stream) => stream.includes('0.9 0 0 0.9 0 0 cm')));
});

test('paper and margins come from the page itself', () => {
  const setup = (page) => pageSetup(printDocument({ title: 't', body: '', page }), 'a4');
  assert.deepEqual(setup('size:letter;margin:0'), { width: 612, height: 792, top: 0, right: 0, bottom: 0, left: 0 });
  assert.deepEqual([setup('size:4in 6in;margin:0').width, setup('size:4in 6in;margin:0').height], [288, 432]);
  assert.equal(setup('size:auto;margin:14mm').width, 595.28);
  assert.ok(Math.abs(setup('size:auto;margin:14mm').left - 39.685) < 0.01);
  assert.equal(pageSetup(printDocument({ title: 't', body: '' })).height, 792);
});

test('pages end between lines, keep a heading with its text, and start where they have to', () => {
  const rows = Array.from({ length: 10 }, (_, i) => [i * 30, i * 30 + 30]);
  assert.deepEqual(pageBreaks({ height: 300, room: 100, solid: rows }), [[0, 90], [90, 180], [180, 270], [270, 300]]);
  // The repeated titles of a table take room on the next pages
  assert.deepEqual(pageBreaks({ height: 300, room: 100, solid: rows, headHeight: (top) => (top > 0 ? 30 : 0) })[1], [90, 150]);
  assert.deepEqual(pageBreaks({ height: 120, room: 100, solid: [[70, 95], [70, 110]] }), [[0, 70], [70, 120]]);
  assert.deepEqual(pageBreaks({ height: 150, room: 100, forced: [40, 150] }), [[0, 40], [40, 140], [140, 150]]);
  // Something higher than a page is cut
  assert.deepEqual(pageBreaks({ height: 250, room: 100, solid: [[0, 250]] }), [[0, 100], [100, 200], [200, 250]]);
  assert.deepEqual(pageBreaks({ height: 0, room: 100 }), [[0, 0]]);
});

test('a sheet that is a little too long is made smaller, one that is far too long keeps its size', () => {
  assert.equal(longestToFit({ height: 110, room: 100, smallest: 0.8 }), 110);
  assert.equal(longestToFit({ height: 100, room: 100, smallest: 0.8 }), 0);
  assert.equal(longestToFit({ height: 400, room: 100, smallest: 0.8 }), 0);
  // Three sheets in one file: 60, 115 and 225 long
  assert.equal(longestToFit({ height: 400, room: 100, forced: [60, 175], smallest: 0.8 }), 115);
});
