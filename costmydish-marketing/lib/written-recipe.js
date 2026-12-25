// A recipe someone wrote on a public calculator that needs the AI reader of an account. It waits in this browser while they sign up, then
// the new recipe screen opens it in the same box.

const KEY = 'cmd-written-recipe:v1';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function keepWritten(text) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ text: String(text).slice(0, 8000), at: Date.now() }));
  } catch {
    // Private mode: they paste it again
  }
}

/** The text that waits, or ''. It stays until dropWritten, so a reload doesn't lose it. */
export function readWritten() {
  try {
    const { text, at } = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') ?? {};
    return typeof text === 'string' && Date.now() - at < MAX_AGE_MS ? text : '';
  } catch {
    return '';
  }
}

export function dropWritten() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing to drop
  }
}
