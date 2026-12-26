/**
 * How a saved dish is doing, in one word for every screen: Home, the dish list and the dish page all ask here.
 * A dish is only "On target" when labor and packaging are in it too, so a missing cost never looks like good news.
 */
import { MARGIN_LABELS } from './food-cost.js';
import { countsWork } from './full-cost.js';

export const NOT_COUNTED = 'Labor and packaging not added';
/** For a dish priced by the profit she wants, where there is no food cost target to be over. */
const GOAL_LABELS = { warning: 'Just under your profit', danger: 'Under your profit' };

/**
 * dish: from loadDishes or loadDish. Returns { key, tone, label, format, urgent }.
 * key: 'loss' | 'over' | 'good' | 'unfinished', the filters of the dish list · tone: a color of StatusPill ('none' for grey)
 * format: the way it is sold that is worst off, when there is one · urgent: belongs under "Needs attention".
 */
export function dishStatus(dish) {
  const { formats, missing } = dish.cost;
  const worst = (status) => formats.filter((format) => format.status === status).sort((a, b) => b.foodCostPercent - a.foodCostPercent)[0] ?? null;
  // A cost that is still missing only makes a loss bigger
  const loss = worst('loss');
  if (loss) return { key: 'loss', tone: 'loss', label: MARGIN_LABELS.loss, format: loss, urgent: true };
  if (missing) return { key: 'unfinished', tone: 'warning', label: `${missing} without a cost`, format: null, urgent: true };
  if (!formats.some((format) => format.status)) return { key: 'unfinished', tone: 'none', label: dish.usedIn?.length ? 'Used in other recipes' : 'No price yet', format: null, urgent: false };
  const over = worst('danger') ?? worst('warning');
  if (over) return { key: 'over', tone: over.status, label: (over.goal ? GOAL_LABELS : MARGIN_LABELS)[over.status], format: over, urgent: over.status === 'danger' };
  if (dish.extrasFailed) return { key: 'unfinished', tone: 'none', label: 'Couldn’t load every cost', format: null, urgent: false };
  if (!countsWork(dish.extras)) return { key: 'unfinished', tone: 'none', label: NOT_COUNTED, format: null, urgent: false };
  return { key: 'good', tone: 'good', label: MARGIN_LABELS.good, format: null, urgent: false };
}
