'use client';

// Something typed in the dashboard that isn't in the account yet, kept in this browser per user.

const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** name: 'light' (a recipe without prices) or 'quote'. */
const keyFor = (name, userId) => `cmd-draft-${name}:v1:${userId}`;

export function readLocalDraft(name, userId) {
  try {
    const { savedAt, value } = JSON.parse(window.localStorage.getItem(keyFor(name, userId))) ?? {};
    return value && typeof value === 'object' && Date.now() - savedAt < MAX_AGE_MS ? value : null;
  } catch {
    return null;
  }
}

/** Returns false when the browser can't keep it. */
export function writeLocalDraft(name, userId, value) {
  try {
    window.localStorage.setItem(keyFor(name, userId), JSON.stringify({ savedAt: Date.now(), value }));
    return true;
  } catch {
    return false;
  }
}

export function dropLocalDraft(name, userId) {
  try {
    window.localStorage.removeItem(keyFor(name, userId));
  } catch {
    // Nothing to remove
  }
}
