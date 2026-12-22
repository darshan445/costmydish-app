// Counts that are typed but not saved yet. They wait in this browser, so a lost connection or a closed tab loses nothing.
// { ingredientId: { quantity, unit, low_level, counted_at } }, one set per account.

// Private mode or full storage: they stay in this tab only
const memory = new Map();
const key = (userId) => `cmd-stock-pending:v1:${userId}`;

export function readPending(userId) {
  if (memory.has(userId)) return memory.get(userId);
  try {
    const saved = JSON.parse(window.localStorage.getItem(key(userId)));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

export function writePending(userId, pending) {
  try {
    if (Object.keys(pending).length) window.localStorage.setItem(key(userId), JSON.stringify(pending));
    else window.localStorage.removeItem(key(userId));
    memory.delete(userId);
  } catch {
    memory.set(userId, pending);
  }
}

/** Waiting counts, without those that a newer count from another device has replaced. saved: Map of id → entry. */
export function stillWaiting(pending, saved) {
  return Object.fromEntries(Object.entries(pending).filter(([id, entry]) => {
    const other = saved.get(id)?.counted_at;
    return !other || (entry.counted_at && new Date(entry.counted_at) >= new Date(other));
  }));
}

/** What is left to save after `sent` went through: anything typed again meanwhile stays. */
export function afterSaving(pending, sent) {
  return Object.fromEntries(Object.entries(pending).filter(([id, entry]) => JSON.stringify(sent[id]) !== JSON.stringify(entry)));
}
