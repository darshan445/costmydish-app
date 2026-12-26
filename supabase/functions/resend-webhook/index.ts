import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { readEvent, signatureOk } from './verify.ts';

// Resend calls this when an email bounced or was reported as spam, so that person never gets another one (public.email_event).
// In Resend: Webhooks, with the events email.bounced and email.complained. Its signing secret is RESEND_WEBHOOK_SECRET here.

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const SECRET = Deno.env.get('RESEND_WEBHOOK_SECRET');
const DOMAIN = 'costmydish.com';

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!SECRET) return new Response('RESEND_WEBHOOK_SECRET is not set', { status: 503 });
  const body = await request.text();
  if (!(await signatureOk(SECRET, request.headers, body).catch(() => false))) return new Response('Bad signature', { status: 401 });

  let event;
  try {
    event = readEvent(JSON.parse(body), DOMAIN);
  } catch {
    return new Response('Bad JSON', { status: 400 });
  }
  if (event) {
    const { error } = await supabase.rpc('email_event', { p_type: event.type, p_resend_id: event.id, p_emails: event.to });
    if (error) {
      console.error(`[resend] ${error.message}`);
      return new Response('Try again', { status: 500 }); // Resend repeats it
    }
    console.log(`[resend] ${event.type} ${event.id}`);
  }
  return new Response('ok');
});
