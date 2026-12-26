import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { addressChecker } from './address.ts';
import { BRAND } from './brand.ts';
import { EXAMPLES } from './emails.ts';
import { renderEmail } from './render.ts';

// Called every 15 minutes by the database (cron job lifecycle-emails). Who gets what is decided in the database (public.email_due); this sends it
// through Resend. Nothing goes out while email_settings.sending is false, or before Resend can report bounces and spam reports to us.
// { "action": "test" } sends every email once to the owner's address, with made-up data, also while sending is off. "app": true for the phone app versions.
// Deployed without the gateway's JWT check: the caller proves itself with the secret in the database's vault.

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const RESEND_WEBHOOK_SECRET = Deno.env.get('RESEND_WEBHOOK_SECRET');
const MAX_PER_RUN = 40;
const PAUSE_MS = 600; // Resend takes a few emails a second

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data as T;
}

type Mail = { from: string; subject: string; html: string; text: string; headers: Record<string, string> };

/** Never throws. again: worth another try later. The key makes sure a second try can't send the same email twice. */
async function send(to: string, mail: Mail, key: string): Promise<{ id?: string; error?: string; again?: boolean }> {
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify({ ...mail, to: [to] }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = await response.json().catch(() => ({}));
    if (response.ok && body.id) return { id: body.id };
    // 401 and 403: the key or the domain isn't right yet. That is ours to fix, not a reason to give up on the person.
    return { error: `${response.status} ${body.message ?? ''}`.trim(), again: [401, 403, 408, 409, 429].includes(response.status) || response.status >= 500 };
  } catch (error) {
    return { error: String(error), again: true };
  }
}

type Settings = { sending: boolean; owner_email: string; postal_address: string | null };

/** app: only the versions for people from the phone app. */
async function sendTests(settings: Settings, app: boolean) {
  // The owner's own token when they have an account, so the unsubscribe link can be tried
  const token = (await rpc<string | null>('email_owner_token')) ?? crypto.randomUUID();
  const run = crypto.randomUUID();
  const results = [];
  for (const example of EXAMPLES.filter((one) => one.app === app)) {
    const mail = renderEmail({ ...example, token, postalAddress: settings.postal_address });
    const result = await send(settings.owner_email, { ...mail, subject: `[Test ${example.about}] ${mail.subject}` }, `test-${run}-${example.kind}-${example.variant}-${example.data.web}`);
    results.push({ about: example.about, ...result });
    await wait(PAUSE_MS);
  }
  return results;
}

async function tellOwner(settings: Settings, reason: string) {
  await send(settings.owner_email, {
    from: BRAND.from.account,
    subject: `${BRAND.name} emails are paused`,
    text: `The automatic emails stopped by themselves: ${reason}.\n\nNobody gets welcome or reminder emails until you turn them on again. Password resets still work.`,
    html: `<p>The automatic emails stopped by themselves: ${reason}.</p><p>Nobody gets welcome or reminder emails until you turn them on again. Password resets still work.</p>`,
    headers: {},
  }, `paused-${new Date().toISOString().slice(0, 13)}`);
}

type Claimed = { id: string; kind: string; variant: string; marketing: boolean; data: Record<string, unknown>; email: string; token: string; postal_address: string | null };

async function run() {
  // Also while sending is off, so turning it on doesn't make every subscriber look new
  await rpc('email_note_plans');
  const { data: settings, error } = await supabase.from('email_settings').select('sending, owner_email, postal_address').single<Settings>();
  if (error) throw new Error(`email_settings: ${error.message}`);
  if (!settings.sending) return { sending: false };
  if (!RESEND_API_KEY || !RESEND_WEBHOOK_SECRET) return { sending: false, missing: [!RESEND_API_KEY && 'RESEND_API_KEY', !RESEND_WEBHOOK_SECRET && 'RESEND_WEBHOOK_SECRET'].filter(Boolean) };

  const unhealthy = await rpc<string | null>('email_check_health');
  if (unhealthy) {
    await tellOwner(settings, unhealthy);
    return { sending: false, paused: unhealthy };
  }

  const counts = { sent: 0, skipped: 0, again: 0, failed: 0 };
  const problemWith = addressChecker();
  for (const row of await rpc<Claimed[]>('email_claim', { p_max: MAX_PER_RUN })) {
    try {
      const problem = await problemWith(row.email);
      if (problem) {
        await rpc('email_mark', { p_id: row.id, p_status: 'skipped', p_error: problem, p_bad_address: true });
        counts.skipped += 1;
        continue;
      }
      const mail = renderEmail({ kind: row.kind, variant: row.variant, marketing: row.marketing, data: row.data, token: row.token, postalAddress: row.postal_address });
      const result = await send(row.email, mail, row.id);
      const status = result.id ? 'sent' : result.again ? 'queued' : 'failed';
      await rpc('email_mark', { p_id: row.id, p_status: status, p_resend_id: result.id ?? null, p_error: result.error ?? null });
      counts[status === 'queued' ? 'again' : status] += 1;
      if (result.error) console.error(`[emails] ${row.kind} ${row.id}: ${result.error}`);
      await wait(PAUSE_MS);
    } catch (error) {
      // Stays queued: the next run picks it up
      console.error(`[emails] ${row.kind} ${row.id}: ${error}`);
      counts.again += 1;
    }
  }
  return { sending: true, ...counts };
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    if (!(await rpc<boolean>('email_job_secret_ok', { p_secret: request.headers.get('x-job-secret') ?? '' }))) return json({ error: 'unauthorized' }, 401);
    const { action, app } = await request.json().catch(() => ({}));
    if (action === 'test') {
      if (!RESEND_API_KEY) return json({ error: 'RESEND_API_KEY is not set' }, 500);
      const { data: settings } = await supabase.from('email_settings').select('sending, owner_email, postal_address').single<Settings>();
      return json({ tests: await sendTests(settings!, app === true) });
    }
    const result = await run();
    console.log(`[emails] ${JSON.stringify(result)}`);
    return json(result);
  } catch (error) {
    console.error(`[emails] ${error}`);
    return json({ error: 'failed' }, 500);
  }
});
