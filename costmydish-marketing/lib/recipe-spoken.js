/**
 * A recipe told in one breath: "two cups flour one cup sugar three eggs". Puts every ingredient on its own line for
 * readRecipe, with numbers as digits. Used for spoken text and for lists typed with commas.
 */
import { parseIngredientLine } from './recipe-scale.js';

const ONES = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const UNITS = 'cups?|tablespoons?|tbsps?|teaspoons?|tsps?|grams?|kilograms?|kilos?|kg|g|ml|millilit(?:er|re)s?|lit(?:er|re)s?|l|ounces?|oz|fluid ounces?|pounds?|lbs?|pints?|quarts?|gallons?|sticks?|cans?|tins?|dozen';
const PARTS = { half: 0.5, quarter: 0.25, third: 1 / 3, quarters: 0.25, thirds: 1 / 3 };
const NUMBER_WORD = `(?:${[...Object.keys(ONES), ...Object.keys(TENS)].join('|')})`;

const digits = (value) => String(Number(value.toFixed(3)));

/** "two hundred and fifty" → "250", "a cup and a half of" → "1.5 cup", "three quarters of a cup" → "0.75 cup". */
function numbersAsDigits(text) {
  const small = (words) => words.toLowerCase().split(/[\s-]+/).reduce((sum, word) => sum + (TENS[word] ?? ONES[word] ?? 0), 0);
  const upTo99 = `(?:(?:${Object.keys(TENS).join('|')})[\\s-]+(?:one|two|three|four|five|six|seven|eight|nine)|${NUMBER_WORD})`;
  return text
    .replace(new RegExp(`\\b(${upTo99}|an?)\\s+hundred(?:\\s+(?:and\\s+)?(${upTo99})(?=\\s+(?:${UNITS})\\b))?\\b`, 'gi'), (_, hundreds, rest) => digits((/^an?$/i.test(hundreds) ? 1 : small(hundreds)) * 100 + (rest ? small(rest) : 0)))
    .replace(new RegExp(`\\b${upTo99}\\b`, 'gi'), (words) => digits(small(words)))
    .replace(/\b(\d+)\s+point\s+(\d+)\b/gi, '$1.$2')
    .replace(/\b(\d+)\s+(half|quarters?|thirds?)\s+(?:of\s+)?(?:an?\s+)?/gi, (_, count, part) => `${digits(count * PARTS[part.toLowerCase()])} `)
    .replace(/\b(\d+)\s+and\s+(?:an?\s+|1\s+)?(half|quarter|third)\b/gi, (_, whole, part) => digits(Number(whole) + PARTS[part.toLowerCase()]))
    .replace(new RegExp(`\\b(an?|\\d+)\\s+(${UNITS})\\s+and\\s+an?\\s+(half|quarter|third)\\b`, 'gi'), (_, count, unit, part) => `${digits((/^an?$/i.test(count) ? 1 : Number(count)) + PARTS[part.toLowerCase()])} ${unit}`)
    .replace(new RegExp(`\\b(?:an?\\s+)?(half|quarter|third)\\s+(?:of\\s+)?(?:an?\\s+)?(?=(?:${UNITS})\\b)`, 'gi'), (_, part) => `${digits(PARTS[part.toLowerCase()])} `)
    .replace(new RegExp(`\\ban?\\s+(?=(?:${UNITS})\\b)`, 'gi'), '1 ')
    // "two 14 ounce cans" is two of one size, not two amounts
    .replace(/(?<!(?:makes|serves|yields)(?: about)? )\b(\d+)\s+(?=\d+(?:\.\d+)?[\s-]?(?:ounces?|oz|grams?|g|ml|millilit(?:er|re)s?)\s+(?:cans?|tins?|jars?|packs?|packets?|bags?|bottles?)\b)/gi, '$1 x ');
}

const AMOUNT = '(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d*\\.\\d+|\\d+)(?:\\s*(?:-|to|or)\\s*(?:\\d+/\\d+|\\d*\\.\\d+|\\d+))?';
const VAGUE = '(?:a |an )?(?:(?:small|large|big|good) )?(?:pinch|dash|handful|splash|drizzle|sprinkle|knob) of|some(?= [a-z])';
const TASTE = '(?:salt and (?:black )?pepper|salt|pepper|sugar|chilli|spices) to taste';
const YIELD = '(?:it |this |that )?(?:makes|serves|yields) (?:about )?\\d+';
// Glue between two ingredients, and what people say around a list
const GLUE = /^(?:and|then|plus|with|also|add|next|um+|uh+|ok(?:ay)?|so|now|i need|we need|you need|i use|i have|ingredients(?: are)?)(?:\s+|$)|[\s,;.]+$|\s+(?:and|then|plus|with|also|add)$/gi;
const STARTS = new RegExp(`(?<![\\w./(-]|\\dx |\\d x )(?:${YIELD}|${AMOUNT}(?![\\d/%]|\\s*(?:-|inch|cm|%|minutes?|mins?|hours?|degrees?))|${VAGUE}|${TASTE})`, 'gi');

function tidy(text) {
  let before;
  let next = text.trim().replace(/^[\s,;.]+/, '');
  do { before = next; next = next.replace(GLUE, '').trim(); } while (next !== before);
  return next;
}

const hasName = (line) => { const read = parseIngredientLine(line); return read.status === 'ok' && read.name !== '' && !/^(for|more|extra|of|to)\b/i.test(read.name); };

/** One line with several ingredients as lines, or null when it isn't one. least: how many clear ingredients it takes. */
function splitLine(line, least) {
  // "Frosting: 150 g butter" starts a new part
  const text = numbersAsDigits(line.replace(/\s+/g, ' ')).replace(/([.;,]\s*)([a-z][a-z ]{2,30}:)\s*/gi, '\n$2\n');
  const parts = text.split('\n').flatMap((part) => {
    if (/:$/.test(part.trim())) return [part.trim()];
    const at = [...part.matchAll(STARTS)].map((match) => match.index);
    const pieces = [part.slice(0, at[0] ?? part.length), ...at.map((from, index) => part.slice(from, at[index + 1]))].map(tidy);
    return pieces.filter((piece, index) => piece || index === 0);
  });
  const title = parts[0].replace(/:$/, '');
  let rest = parts.slice(1);
  // "flour 2 cups sugar 1 cup": each name comes before its amount
  const bare = (piece) => parseIngredientLine(piece).name === '' || new RegExp(`^${AMOUNT}(?:\\s+(?:${UNITS}))?$`, 'i').test(piece);
  if (title && rest.length > 1 && bare(rest.at(-1)) && !bare(rest[0])) {
    const split = rest.map((piece) => piece.match(new RegExp(`^(${AMOUNT}(?:\\s+(?:${UNITS})\\b)?)\\s*(.*)$`, 'i')));
    if (split.every(Boolean)) {
      const names = [title, ...split.map((match) => match[2])];
      rest = split.map((match, index) => `${match[1]} ${names[index]}`);
      return rest.length >= least && rest.every(hasName) && names.slice(0, -1).every((name) => name.split(' ').length <= 4) ? rest : null;
    }
  }
  if (rest.filter(hasName).length < least) return null;
  return title ? [title[0].toUpperCase() + title.slice(1), '', ...rest] : rest;
}

/** The text with one ingredient per line. Text that already is a list comes back as it was. */
export function splitSpoken(text) {
  if (text.includes('\t')) return text;
  const lines = text.split('\n');
  const filled = lines.filter((line) => line.trim()).length;
  // In a longer recipe two numbers on a line are usually one ingredient, so there it takes three
  return lines.flatMap((line) => splitLine(line, filled === 1 ? 2 : 3) ?? [line]).join('\n');
}
