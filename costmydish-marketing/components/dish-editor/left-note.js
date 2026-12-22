/** What a save leaves out for now, or ''. left: { ingredients, unread } from the dish editor. */
export function leftNote({ ingredients, unread }) {
  const parts = [];
  if (ingredients.length) parts.push(`${ingredients.length} ${ingredients.length === 1 ? 'ingredient' : 'ingredients'} without a full price`);
  if (unread.length) parts.push(`${unread.length} pasted ${unread.length === 1 ? 'line' : 'lines'} to check`);
  if (!parts.length) return '';
  return `Not in this save yet: ${parts.join(' and ')}. We keep them in this browser, so you can finish them when you edit the dish.`;
}
