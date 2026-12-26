/** The steps of a recipe, one per line. */
export const MAX_STEPS_TEXT = 20000;

// "2.5 cups" and "12-minute rest" start with a real number
const NUMBER = /^(?:step\s*)?\d{1,2}\s*(?:[.):](?=\s|\p{L})|[-–]\s)\s*|^step\s*\d{1,2}\s+|^[-•*·▢☐]\s*/iu;
/** ["Cream the butter and sugar", …] without numbers and bullets: the page and the sheet number them. */
export const stepsList = (text) => String(text ?? '').split(/\r?\n/).map((line) => line.trim().replace(NUMBER, '').trim()).filter(Boolean);

const START = /^#*\s*(?:the\s+)?(?:instructions?|directions?|method|steps?|preparation|procedure|how to (?:make|bake|cook)(?: \S+){0,4})\s*:?$/i;
const END = /^#*\s*(?:(?:recipe |baker.?s |cook.?s )?notes?|tips?|nutrition(?:al)?(?: (?:facts|information))?|storage|equipment|ingredients?|faqs?|video)\s*:?$/i;

/** The steps in a pasted recipe: what stands under "Instructions" or "Directions". One long paragraph becomes a step per sentence. [] without such a heading, or with two. */
export function stepsIn(text) {
  const lines = String(text ?? '').split(/\r?\n/).map((line) => line.trim());
  const from = lines.findIndex((line) => START.test(line));
  // Two recipes in one text: whose steps are they?
  if (from < 0 || lines.filter((line) => START.test(line)).length > 1) return [];
  const rest = lines.slice(from + 1);
  const end = rest.findIndex((line) => END.test(line));
  const steps = stepsList(rest.slice(0, end < 0 ? undefined : end).join('\n')).filter((line) => !/^\d+$/.test(line));
  return steps.length === 1 && steps[0].length > 120 ? steps[0].split(/(?<=[a-z)°][.!])\s+(?=[A-Z])/).map((step) => step.trim()) : steps;
}
