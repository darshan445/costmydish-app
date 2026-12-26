// Resend signs its webhooks the Svix way: HMAC-SHA256 over "id.timestamp.body" with the base64 part of the whsec_ secret.

const TOLERANCE_SECONDS = 5 * 60;

const bytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

export async function signatureOk(secret: string, headers: Headers, body: string, now = Date.now()) {
  const id = headers.get('svix-id');
  const timestamp = headers.get('svix-timestamp');
  const signatures = headers.get('svix-signature');
  if (!id || !timestamp || !signatures || !(Math.abs(now / 1000 - Number(timestamp)) <= TOLERANCE_SECONDS)) return false;
  const key = await crypto.subtle.importKey('raw', bytes(secret.replace(/^whsec_/, '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signed = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${timestamp}.${body}`));
  const expected = btoa(String.fromCharCode(...new Uint8Array(signed)));
  return signatures.split(' ').some((part) => part.startsWith('v1,') && same(part.slice(3), expected));
}

type ResendEvent = { type?: string; data?: { email_id?: string; from?: string; to?: string[] | string; bounce?: { type?: string } } };

/**
 * What an event means for us, or null when there is nothing to do. One Resend account sends for several products, so only emails from
 * this product's domains count. A temporary bounce (a full mailbox) doesn't block anyone.
 */
export function readEvent(event: ResendEvent, domain: string) {
  const { data } = event;
  const from = (data?.from ?? '').toLowerCase().replace(/^.*<|>.*$/g, '').split('@')[1] ?? '';
  if (from !== domain && !from.endsWith(`.${domain}`)) return null;
  const to = [data?.to ?? []].flat().filter(Boolean);
  if (!to.length) return null;
  if (event.type === 'email.complained') return { type: 'complained', id: data?.email_id ?? '', to };
  if (event.type === 'email.bounced' && !/^(temporary|transient)$/i.test(data?.bounce?.type ?? '')) return { type: 'bounced', id: data?.email_id ?? '', to };
  return null;
}
