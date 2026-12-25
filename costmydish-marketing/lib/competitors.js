// Competitor facts for /recipe-costing-software and the alternative pages.
// Everything here was read on the vendors' own pricing pages on CHECKED_ON. Re-check before editing:
// prices change, and we only state what their pages say.

import { BUSINESS_ANNUAL_PRICE, BUSINESS_MONTHLY_PRICE, FREE_PLAN_LIMITS, HOBBYIST_MONTHLY_PRICE } from '@/lib/plans';

export const CHECKED_ON = '2026-12-23';
export const CHECKED_ON_TEXT = '23 December 2026';

export const COSTMYDISH = {
  name: 'CostMyDish',
  price: `Free plan (${FREE_PLAN_LIMITS}). Hobbyist ${HOBBYIST_MONTHLY_PRICE}/mo. Business ${BUSINESS_MONTHLY_PRICE}/mo or ${BUSINESS_ANNUAL_PRICE}/yr, unlimited dishes`,
  platforms: 'Web, iPhone and Android apps',
  bestFor: 'Single kitchens, cafés, bakers, caterers and food trucks that want recipe costing and pricing',
  inventory: 'On the website: inventory count and receipt scan. No supplier orders, no register (POS) link, one location',
  labels: 'On the website: US Nutrition Facts labels from USDA food data (1 label saved free, every dish on Business). No Canadian format, no lab tests',
};

export const COMPETITORS = [
  {
    key: 'meez',
    name: 'meez',
    price: 'Starter $24/mo ($19/mo billed yearly), Pro $119/mo ($89), Premium $199/mo ($179), Enterprise custom',
    platforms: 'Web',
    bestFor: 'Chefs and kitchen teams up to multi-unit restaurant groups',
    inventory: 'Inventory from Pro; invoice processing from Premium',
    labels: 'USDA nutrition labels on Enterprise',
    source: { label: 'meez pricing', href: 'https://www.getmeez.com/pricing' },
  },
  {
    key: 'recipal',
    name: 'ReciPal',
    price: '$29 per recipe, Business $59/mo ($49/mo yearly), Business Plus $129/mo ($107/mo yearly)',
    platforms: 'Web',
    bestFor: 'Small food brands that need nutrition labels and product costing',
    inventory: 'Paid inventory add-on ($30 or $70/mo more)',
    labels: 'Yes: FDA and CFIA label formats',
    source: { label: 'ReciPal pricing', href: 'https://www.recipal.com/pricing' },
  },
  {
    key: 'fillet',
    name: 'Fillet',
    price: 'One cook $29.99/mo, team $59.99/mo, 7-day free trial, two months free when paid yearly',
    platforms: 'Not stated on the pricing page',
    bestFor: 'Small professional kitchens that also order from vendors',
    inventory: 'Yes: stock by storage location and vendor orders by email, on every plan',
    labels: 'Not listed',
    source: { label: 'Fillet pricing', href: 'https://getfillet.com/pricing' },
  },
  {
    key: 'marketman',
    name: 'MarketMan',
    price: 'Starter $249/mo, Growth $299/mo, Enterprise from $449',
    platforms: 'Web, iOS and Android',
    bestFor: 'Independent restaurants to chains that run inventory, ordering and invoices',
    inventory: 'Yes: counts, ordering, invoice scanning, POS and accounting integrations',
    labels: 'Not listed (allergens in the digital cookbook)',
    source: { label: 'MarketMan pricing', href: 'https://www.marketman.com/pricing' },
  },
  {
    key: 'apicbase',
    name: 'Apicbase',
    price: 'Not published: one HQ license plus one license per outlet',
    platforms: 'Web',
    bestFor: 'Multi-site restaurant, hotel and catering groups',
    inventory: 'Yes: purchasing, inventory and 40+ POS integrations',
    labels: 'Allergen and nutrition data',
    source: { label: 'Apicbase pricing', href: 'https://get.apicbase.com/pricing-plans/' },
  },
  {
    key: 'galley',
    name: 'Galley',
    price: 'Quoted: corporate license plus a monthly rate per location (Recipe Book from $26/location/mo at 401+ locations)',
    platforms: 'Web',
    bestFor: 'Independent and multi-unit kitchens up to enterprise, multi-brand operators',
    inventory: 'Invoices from Essentials; inventory and purchasing from Growth',
    labels: 'Nutrition for labels from Launch',
    source: { label: 'Galley pricing', href: 'https://www.galleysolutions.com/pricing-test' },
  },
  {
    key: 'spreadsheet',
    name: 'Excel or Google Sheets',
    price: 'Free (or part of Microsoft 365 / Google Workspace)',
    platforms: 'Any computer; awkward on a phone',
    bestFor: 'A handful of recipes, if you are happy to maintain formulas',
    inventory: 'Only what you build yourself',
    labels: 'No',
  },
];

export function competitor(key) {
  return COMPETITORS.find((item) => item.key === key);
}
