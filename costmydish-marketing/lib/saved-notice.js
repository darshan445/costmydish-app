// "Dish saved." on the dish page right after a save. Kept in memory rather than in the address: Next's client
// cache can reuse an earlier ?saved=… of the same page, and a reload shouldn't repeat the message.

let last = null;

/** kind: 'new' or 'changes'. Call just before going to the dish page. */
export function noteSaved(recipeId, kind) {
  last = { recipeId, kind, at: Date.now() };
}

/** 'new', 'changes' or null when this dish wasn't just saved. */
export function savedKind(recipeId) {
  return last && last.recipeId === recipeId && Date.now() - last.at < 60_000 ? last.kind : null;
}
