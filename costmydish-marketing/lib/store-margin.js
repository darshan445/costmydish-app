/** What a store keeps on a wholesale price: many mark up to about twice what they pay, so a thin margin is a likely no. */
export const LOW_STORE_MARGIN = 30;

/**
 * null when the store keeps enough or there is no retail price, else { percent, price, belowCost }:
 * what it keeps, the wholesale price that leaves it LOW_STORE_MARGIN percent, and whether that price is under what one costs to make.
 */
export function thinStoreMargin({ wholesale, retail, cost }) {
  if (!(wholesale > 0) || !(retail > wholesale)) return null;
  const percent = (1 - wholesale / retail) * 100;
  if (percent >= LOW_STORE_MARGIN - 0.05) return null;
  const price = Math.floor(retail * (100 - LOW_STORE_MARGIN) + 1e-6) / 100;
  return { percent, price, belowCost: price < cost };
}
