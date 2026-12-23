/** Features that start from a dish: where "+ New dish" comes back to once the dish is saved, and what they are called. */
export const DISH_FEATURES = {
  label: { name: 'your label', href: (id) => `/dashboard/dishes/label?id=${id}` },
  nutrition: { name: 'nutrition', href: (id) => `/dashboard/dishes/nutrition?id=${id}` },
  batch: { name: 'your batch', href: (id) => `/dashboard/dishes/batch?dishes=${id}` },
  quote: { name: 'your quote', href: (id, quoteId) => `/dashboard/quotes/edit?${quoteId ? `id=${encodeURIComponent(quoteId)}&` : ''}add=${id}` },
};

export const newDishHref = (feature, { quoteId, recipeId } = {}) => `/dashboard/calculate?for=${feature}${quoteId ? `&quote=${encodeURIComponent(quoteId)}` : ''}${recipeId ? `&recipe=${encodeURIComponent(recipeId)}` : ''}`;
