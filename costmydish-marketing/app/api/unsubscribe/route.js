import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/server/supabase-admin';
import { siteConfig } from '@/lib/site';

// The unsubscribe link of our emails. Gmail and Yahoo send a POST here from their own Unsubscribe button (List-Unsubscribe-Post), the page
// /unsubscribe does too. ?undo=1 turns the emails back on. No sign-in: the token in the link says who it is.

export const dynamic = 'force-dynamic';

const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('t') ?? '';
  if (!TOKEN.test(token)) return NextResponse.json({ error: 'link' }, { status: 404 });
  const { data, error } = await getAdminSupabase().rpc('email_unsubscribe', { p_token: token, p_undo: searchParams.get('undo') === '1' });
  if (error) {
    console.error(`[unsubscribe] ${error.message}`);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
  return data ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'link' }, { status: 404 });
}

/** Someone opened the address itself. Mail scanners do that too, so it only shows the page and changes nothing. */
export function GET(request) {
  const token = new URL(request.url).searchParams.get('t') ?? '';
  return NextResponse.redirect(`${siteConfig.url}/unsubscribe${TOKEN.test(token) ? `?t=${token}` : ''}`, 302);
}
