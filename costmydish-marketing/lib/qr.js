/**
 * A QR code for a short web address, made in the browser: byte mode, error correction L, versions 1 to 5 (up to 106 bytes).
 * Those versions have one block and no version bits, which keeps this small. Follows ISO/IEC 18004.
 */
const DATA_WORDS = [19, 34, 55, 80, 108];
const CHECK_WORDS = [7, 10, 15, 20, 26];

const EXP = [];
for (let i = 0, value = 1; i < 255; i += 1) { EXP.push(value); value = (value << 1) ^ (value & 128 ? 0x11d : 0); }
const multiply = (a, b) => (a && b ? EXP[(EXP.indexOf(a) + EXP.indexOf(b)) % 255] : 0);

/** Reed-Solomon check words. */
function checkWords(data, count) {
  let generator = [1];
  for (let i = 0; i < count; i += 1) generator = [...generator, 0].map((value, at) => value ^ multiply(generator[at - 1] ?? 0, EXP[i]));
  const rest = [...data, ...Array(count).fill(0)];
  data.forEach((_, at) => { const lead = rest[at]; generator.forEach((value, i) => { rest[at + i] ^= multiply(value, lead); }); });
  return rest.slice(data.length);
}

const MASKS = [
  (r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2,
  (r, c) => ((r * c) % 2) + ((r * c) % 3), (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2,
];

/** Long runs, solid blocks and an uneven mix are harder to scan. */
function penalty(grid) {
  const size = grid.length;
  let score = 0;
  for (const lines of [grid, grid.map((_, c) => grid.map((row) => row[c]))]) {
    for (const line of lines) for (const run of line.map(Number).join('').match(/0+|1+/g)) if (run.length >= 5) score += run.length - 2;
  }
  for (let r = 1; r < size; r += 1) for (let c = 1; c < size; c += 1) if (new Set([grid[r][c], grid[r - 1][c], grid[r][c - 1], grid[r - 1][c - 1]]).size === 1) score += 3;
  return score + Math.floor(Math.abs(grid.flat().filter(Boolean).length / size ** 2 - 0.5) * 20) * 10;
}

/** Rows of true (dark) and false, or null when the text is too long. mask: only for tests. */
export function qrMatrix(text, mask = null) {
  const bytes = [...new TextEncoder().encode(text)];
  const version = DATA_WORDS.findIndex((words) => bytes.length + 2 <= words) + 1;
  if (!version) return null;
  const words = DATA_WORDS[version - 1];
  const bits = `0100${[bytes.length, ...bytes].map((byte) => byte.toString(2).padStart(8, '0')).join('')}0000`;
  const data = bits.match(/.{8}/g).map((byte) => parseInt(byte, 2));
  for (let i = 0; data.length < words; i += 1) data.push(i % 2 ? 17 : 236);
  const stream = [...data, ...checkWords(data, CHECK_WORDS[version - 1])].map((byte) => byte.toString(2).padStart(8, '0')).join('');

  const size = 17 + version * 4;
  const fixed = Array.from({ length: size }, () => Array(size).fill(null));
  const square = (top, left, half, dark) => {
    for (let r = -half; r <= half; r += 1) for (let c = -half; c <= half; c += 1) if (fixed[top + r]?.[left + c] !== undefined) fixed[top + r][left + c] = dark(Math.max(Math.abs(r), Math.abs(c)));
  };
  for (const [r, c] of [[3, 3], [3, size - 4], [size - 4, 3]]) square(r, c, 4, (ring) => ring !== 2 && ring !== 4);
  if (version > 1) square(size - 7, size - 7, 2, (ring) => ring !== 1);
  for (let i = 8; i < size - 8; i += 1) { fixed[6][i] = i % 2 === 0; fixed[i][6] = i % 2 === 0; }
  // Where the format bits go: twice, around the corners
  const format = Array.from({ length: 15 }, (_, i) => [
    i < 6 ? [i, 8] : i < 8 ? [i + 1, 8] : i === 8 ? [8, 7] : [8, 14 - i],
    i < 8 ? [8, size - 1 - i] : [size - 15 + i, 8],
  ]);
  for (const [r, c] of format.flat()) fixed[r][c] = false;
  fixed[size - 8][8] = true;

  const draw = (number) => {
    const grid = fixed.map((row) => [...row]);
    let at = 0;
    for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
      if (right === 6) right = 5;
      for (let i = 0; i < size; i += 1) {
        const r = up ? size - 1 - i : i;
        for (const c of [right, right - 1]) if (fixed[r][c] === null) { grid[r][c] = (stream[at] === '1') !== (MASKS[number](r, c) === 0); at += 1; }
      }
    }
    // Level L is 01, then the mask and its check bits
    const value = 8 | number;
    let rest = value << 10;
    for (let i = 14; i >= 10; i -= 1) if (rest & (1 << i)) rest ^= 0x537 << (i - 10);
    const code = ((value << 10) | rest) ^ 0x5412;
    format.forEach((places, i) => places.forEach(([r, c]) => { grid[r][c] = Boolean((code >> i) & 1); }));
    return grid;
  };
  if (mask != null) return draw(mask);
  return MASKS.map((_, number) => draw(number)).reduce((best, grid) => (penalty(grid) < penalty(best) ? grid : best));
}
