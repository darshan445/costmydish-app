import { NextResponse } from 'next/server';
import { findFoods, foodsById, matchNames } from '@/lib/server/foods';

const MAX_LIST = 120;
const MAX_TEXT = 200;
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 120;

// Per server instance, so a soft limit: enough to stop a loop from keeping the search busy
const seen = new Map();
function tooMany(request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const entry = seen.get(ip);
  if (!entry || now - entry.since > WINDOW_MS) {
    if (seen.size > 5000) for (const [key, value] of seen) if (now - value.since > WINDOW_MS) seen.delete(key);
    seen.set(ip, { since: now, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_REQUESTS;
}

const isList = (value, ok) => Array.isArray(value) && value.length <= MAX_LIST && value.every(ok);
const isText = (value) => typeof value === 'string' && value.length <= MAX_TEXT;

/**
 * Looks up foods in the USDA list. POST so ingredient names stay out of URLs and logs; nothing is stored.
 * { search: 'butter' } → { foods } · { names: [...], ids: [...] } → { matches: one per name, foods: one per known id }
 */
export async function POST(request) {
  if (tooMany(request)) return NextResponse.json({ error: 'Too many searches. Wait a minute and try again.' }, { status: 429 });
  const body = await request.json().catch(() => null);
  if (isText(body?.search)) return NextResponse.json({ foods: findFoods(body.search) });
  const names = body?.names ?? [];
  const ids = body?.ids ?? [];
  if (!body || !isList(names, isText) || !isList(ids, Number.isSafeInteger) || names.length + ids.length === 0) {
    return NextResponse.json({ error: 'Send search, names or ids.' }, { status: 400 });
  }
  return NextResponse.json({ matches: matchNames(names), foods: foodsById(ids) });
}
