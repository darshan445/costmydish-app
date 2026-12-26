/** Reads the nutrition label form: which numbers stand, which are missing, and the label they make. No React here. */
import { factProblems, LABEL_KEYS, packageOf, servingsText, unsettled } from './nutrition-label.js';
import { numberError, readNumber } from './tool-number.js';

export const LABEL_START = { size: '', container: '', typed: {}, package: 'standard', layout: 'vertical', sheetId: 'letter', servingGrams: '', confirmed: false, addedConfirmed: false };
export const factRule = { optional: true, max: 100000 };
export const gramRule = { allowZero: false, max: 10000 };

/**
 * values: see LABEL_START (typed holds corrections for one serving) · parts: portions(), or null when every number is typed
 * · open: ingredients that aren't counted yet.
 * → { label: data for nutritionLabelHtml or null while something is missing, missing: nutrients USDA has no figure for, without, wrong, problems, weight, container, pack, layout }
 */
export function readLabelForm(values, { parts = null, manual = false, open = [] } = {}) {
  const typed = values.typed ?? {};
  const perServing = manual ? null : parts?.perServing ?? null;
  const missing = perServing ? unsettled(perServing).filter((key) => key !== 'addedSugars') : [];
  const facts = Object.fromEntries(LABEL_KEYS.map((key) => [key, readNumber(typed[key], factRule) ?? (!perServing || missing.includes(key) ? null : perServing[key].value)]));
  const weight = manual ? readNumber(values.servingGrams, gramRule) : parts?.servingGrams ?? null;
  const container = readNumber(values.container, gramRule);
  const wrong = LABEL_KEYS.some((key) => numberError(typed[key], factRule)) || Boolean(numberError(values.container, { ...gramRule, optional: true }));
  const without = LABEL_KEYS.filter((key) => facts[key] == null);
  const pack = packageOf(values.package);
  const complete = !without.length && !wrong && weight > 0 && !open.length;
  // One serving in the pack: there is no second column to show
  const layout = !pack.layouts.includes(values.layout) || (values.layout === 'dual' && !(container > 1)) ? pack.layouts[0] : values.layout;
  return {
    label: complete ? { servings: container ? servingsText(container) : '', size: values.size.trim(), grams: weight, facts, ...(layout === 'dual' ? { count: container } : {}) } : null,
    pack,
    layout,
    perServing, missing, without, wrong, weight, container,
    problems: without.length ? [] : factProblems(facts),
  };
}
