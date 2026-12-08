import { NextResponse } from 'next/server';
import { createPortalSession, dodoConfig, findCustomerId } from '@/lib/server/dodo';
import { userFromRequest } from '@/lib/server/supabase-admin';

export const dynamic = 'force-dynamic';

/** A link to the signed-in user's Dodo billing portal (change card, invoices, cancel). */
export async function POST(request) {
  const config = dodoConfig();
  if (!config) return NextResponse.json({ error: 'Billing isn’t available right now.' }, { status: 503 });

  const user = await userFromRequest(request);
  if (!user) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 });

  try {
    const customerId = await findCustomerId(config, user);
    if (!customerId) return NextResponse.json({ error: 'No web subscription found for this account.' }, { status: 404 });
    const session = await createPortalSession(config, customerId);
    if (!session?.link) throw new Error('Dodo returned no portal link');
    return NextResponse.json({ url: session.link });
  } catch (error) {
    console.error('[billing] portal failed:', error);
    return NextResponse.json({ error: 'Couldn’t open billing. Please try again in a minute.' }, { status: 502 });
  }
}
