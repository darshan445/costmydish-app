/**
 * A simple profit and loss for a week, month or year.
 * COGS = opening stock + purchases − closing stock. Prime cost = COGS + labour.
 * Break-even sales = fixed costs ÷ (1 − variable costs ÷ sales); food, fees and the chosen share of labour are variable.
 */
export function restaurantProfit({ sales, opening = 0, purchases = 0, closing = 0, labour = 0, rent = 0, utilities = 0, otherFixed = 0, fees = 0, labourVariablePercent = 0 }) {
  if (!(sales > 0)) return null;
  const cogs = opening + purchases - closing;
  if (cogs < 0) return null;
  const overheads = rent + utilities + otherFixed + fees;
  const prime = cogs + labour;
  const profit = sales - prime - overheads;
  const variable = cogs + fees + (labour * labourVariablePercent) / 100;
  const fixed = prime + overheads - variable;
  const contribution = 1 - variable / sales;
  const breakEven = contribution > 0 ? fixed / contribution : null;
  const share = (value) => (value / sales) * 100;
  return {
    cogs,
    prime,
    grossProfit: sales - cogs,
    overheads,
    profit,
    fixed,
    variable,
    breakEven,
    // How far sales can fall before the profit is gone (negative when below break-even)
    cushion: breakEven == null ? null : share(sales - breakEven),
    percent: {
      cogs: share(cogs), labour: share(labour), prime: share(prime), gross: share(sales - cogs), rent: share(rent), utilities: share(utilities), otherFixed: share(otherFixed), fees: share(fees), profit: share(profit),
    },
  };
}
