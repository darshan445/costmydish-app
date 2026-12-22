/** Pages the portion and serving figures come from, so every page cites the same address. */
export const USDA_GRAINS = { href: 'https://foodbuyingguide.fns.usda.gov/files/Reports/USDA_FBG_Section4_GrainsYieldTable.pdf', label: 'USDA Food Buying Guide: grains' };
export const USDA_MEATS = { href: 'https://foodbuyingguide.fns.usda.gov/files/Reports/USDA_FBG_Section1_MeatsAndMeatAlternatesYieldTable.pdf', label: 'USDA Food Buying Guide: meats' };
export const FDA_AMOUNTS = { href: 'https://www.law.cornell.edu/cfr/text/21/101.12', label: 'FDA reference amounts, 21 CFR 101.12' };
export const FSIS_LEFTOVERS = { href: 'https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/leftovers-and-food-safety', label: 'USDA FSIS: leftovers and food safety' };
export const ALMANAC = { href: 'https://www.almanac.com/party-planner-cooking-crowd', label: 'The Old Farmer’s Almanac: cooking for a crowd' };
export const BBQ_MEAT = { href: 'https://www.smokedbbqsource.com/how-much-meat-per-person/', label: 'Smoked BBQ Source: meat per person' };
export const BBQ_BRISKET = { href: 'https://www.smokedbbqsource.com/how-much-brisket-per-person/', label: 'Smoked BBQ Source: brisket' };
export const BBQ_PORK = { href: 'https://www.smokedbbqsource.com/how-much-pulled-pork-per-person/', label: 'Smoked BBQ Source: pulled pork' };
export const WILTON = { href: 'https://wilton.com/baking-inspiration/cake-baking-serving-guide/', label: 'Wilton: cake baking and serving guide' };
export const WEBSTAURANT_SHEETS = { href: 'https://www.webstaurantstore.com/article/291/sheet-cake-sizes.html', label: 'WebstaurantStore: sheet cake sizes' };
/** US city average prices from the Bureau of Labor Statistics, on FRED. */
export const fred = (id, label) => ({ href: `https://fred.stlouisfed.org/series/${id}`, label: `BLS average price of ${label}, on FRED` });
