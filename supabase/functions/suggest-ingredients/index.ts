import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
const OPENAI_MODEL = Deno.env.get('OPENAI_MODEL') || 'gpt-4o-mini';

const MAX_NAMES = 20;
const MAX_LIBRARY_HINTS = 80;
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/\s+/g, ' ').trim();
}

function uniqueNames(names: string[], limit = MAX_NAMES): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (!cleaned || cleaned.length > 80) continue;
    const key = normalizeName(cleaned);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= limit) break;
  }
  return out;
}

function parseNamesFromModel(content: string): string[] {
  const trimmed = content.trim();
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return uniqueNames(parsed.map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && typeof item.name === 'string') return item.name;
        return '';
      }));
    }
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.ingredients)) {
      return uniqueNames(parsed.ingredients.map((item: unknown) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && typeof (item as { name?: string }).name === 'string') {
          return (item as { name: string }).name;
        }
        return '';
      }));
    }
  } catch {
    // Fall through to line parsing
  }

  return uniqueNames(
    trimmed
      .split('\n')
      .map((line) => line.replace(/^[-*\d.)\s]+/, '').replace(/^"|"$/g, '').trim()),
  );
}

function isExcluded(name: string, excluded: string[]): boolean {
  const key = normalizeName(name);
  return excluded.some((ex) => normalizeName(ex) === key);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  if (!OPENAI_API_KEY) {
    console.error('[suggest-ingredients] OPENAI_API_KEY not set');
    return json({ error: 'Suggestions are temporarily unavailable.' }, 503);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return json({ error: 'Sign in required.' }, 401);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData?.user) {
    return json({ error: 'Sign in required.' }, 401);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }

  const dishName = String(body.dish_name ?? '').replace(/\s+/g, ' ').trim();
  if (dishName.length < 2) {
    return json({ error: 'Enter a dish name first.' }, 400);
  }

  const mode = body.mode === 'more' ? 'more' : 'fill';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const region = typeof body.region === 'string' ? body.region.trim().toUpperCase() : '';
  const currency = typeof body.currency === 'string' ? body.currency.trim().toUpperCase() : '';
  const unitSystem = body.unit_system === 'imperial' ? 'imperial' : 'metric';
  const existing = Array.isArray(body.existing_names)
    ? uniqueNames(body.existing_names.map((n) => String(n ?? '')), 40)
    : [];
  const libraryNames = Array.isArray(body.library_names)
    ? uniqueNames(body.library_names.map((n) => String(n ?? '')), MAX_LIBRARY_HINTS)
    : [];

  const fillSystem = [
    'You list common cooking ingredients for a dish in a food-cost app.',
    'Return ONLY a JSON array of ingredient name strings.',
    'Names only — no quantities, units, prices, brands, or notes.',
    'Use short grocery-style names (e.g. "Flour", "Butter", "Eggs").',
    'Give a COMPLETE everyday recipe list for this dish in the given region — include the usual pantry staples.',
    `Return 8–15 ingredients. Never more than ${MAX_NAMES}.`,
    'Do not invent exotic specialty items unless the dish name clearly needs them.',
    'If a library name fits, use that exact spelling instead of a synonym.',
    'No markdown, no explanation, no object wrapper — just a JSON array of strings.',
  ].join(' ');

  const moreSystem = [
    'You suggest ADDITIONAL cooking ingredients for a dish that already has some items.',
    'Return ONLY a JSON array of ingredient name strings.',
    'Names only — no quantities, units, prices, brands, or notes.',
    'Suggest only useful extras that are commonly missing — not a full new recipe.',
    'Do NOT repeat anything already on the dish (including close synonyms).',
    'Return at most 8 ingredients. Prefer 3–6. Empty array [] is OK if nothing useful is missing.',
    'If a library name fits, use that exact spelling instead of a synonym.',
    'No markdown, no explanation — just a JSON array of strings.',
  ].join(' ');

  const userPrompt = [
    `Mode: ${mode}`,
    `Dish: ${dishName}`,
    category ? `Category: ${category}` : null,
    region ? `Country/region code: ${region}` : null,
    currency ? `Currency: ${currency}` : null,
    `Unit system (context only; do not include units): ${unitSystem}`,
    existing.length > 0
      ? `Already on the dish (do not repeat or rephrase): ${existing.join(', ')}`
      : 'Already on the dish: (none)',
    libraryNames.length > 0
      ? `Prefer these exact library names when they fit: ${libraryNames.join(', ')}`
      : null,
  ].filter(Boolean).join('\n');

  try {
    const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        temperature: 0,
        max_tokens: 400,
        messages: [
          { role: 'system', content: mode === 'more' ? moreSystem : fillSystem },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!openaiRes.ok) {
      const errText = await openaiRes.text();
      console.error('[suggest-ingredients] OpenAI error', openaiRes.status, errText.slice(0, 400));
      return json({ error: 'Could not suggest ingredients. Please try again.' }, 502);
    }

    const openaiJson = await openaiRes.json();
    const content = openaiJson?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      return json({ error: 'Could not suggest ingredients. Please try again.' }, 502);
    }

    const names = parseNamesFromModel(content).filter((name) => !isExcluded(name, existing));

    if (names.length === 0) {
      // Not a failure — dish is covered or model had nothing new
      return json({ names: [], exhausted: true, mode });
    }

    return json({ names, exhausted: false, mode });
  } catch (e) {
    console.error('[suggest-ingredients] error', e?.message ?? e);
    return json({ error: 'Could not suggest ingredients. Please try again.' }, 500);
  }
});
