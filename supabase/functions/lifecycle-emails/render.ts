import { BRAND } from './brand.ts';
import { firstName, writeEmail, type Block, type Data } from './emails.ts';

// Turns the words of an email into what is sent: HTML, plain text and headers.

type Ask = { kind: string; variant: string; marketing: boolean; data: Data; token: string; postalAddress?: string | null };

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const bold = (text: string) => escape(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const plain = (text: string) => text.replace(/\*\*(.+?)\*\*/g, '$1');

function link(path: string, kind: string, variant: string) {
  const url = new URL(path, BRAND.site);
  url.searchParams.set('utm_source', 'email');
  url.searchParams.set('utm_medium', 'lifecycle');
  url.searchParams.set('utm_campaign', [kind, variant].filter(Boolean).join('-'));
  return url.toString();
}

/** Logo and name at the top of every email. The name is text, so it is there too when someone blocks pictures. */
export const HEADER = `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;"><tr>`
  + `<td style="padding:0 10px 0 0;"><a href="${BRAND.site}/"><img src="${BRAND.logo}" width="40" height="40" alt="" style="display:block;border:0;width:40px;height:40px;"></a></td>`
  + `<td style="font-size:18px;font-weight:700;color:${BRAND.color};">${escape(BRAND.name)}</td></tr></table>`;

const P = 'margin:0 0 16px;font-size:16px;line-height:1.55;color:#1f2937;';

export function renderEmail({ kind, variant, marketing, data, token, postalAddress }: Ask) {
  const email = writeEmail(kind, variant, data);
  const name = firstName(data.name);
  const hello = name ? `Hi ${name},` : 'Hi,';
  const url = (path: string) => link(path, kind, variant);
  const unsubscribe = `${BRAND.site}/unsubscribe?t=${token}`;

  const html = (block: Block) => {
    if ('p' in block) return `<p style="${P}">${bold(block.p)}</p>`;
    if ('list' in block) return `<ul style="margin:0 0 16px;padding:0 0 0 20px;">${block.list.map((item) => `<li style="margin:0 0 8px;font-size:16px;line-height:1.55;color:#1f2937;">${bold(item)}</li>`).join('')}</ul>`;
    if ('button' in block) {
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="border-radius:10px;background:${BRAND.color};"><a href="${escape(url(block.path))}" style="display:inline-block;padding:13px 22px;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">${escape(block.button)}</a></td></tr></table>`;
    }
    return `<p style="${P}"><a href="${escape(url(block.path))}" style="color:${BRAND.color};">${escape(block.link)}</a></p>`;
  };
  const text = (block: Block) => {
    if ('p' in block) return plain(block.p);
    if ('list' in block) return block.list.map((item) => `- ${plain(item)}`).join('\n');
    return `${'button' in block ? block.button : block.link}: ${url(block.path)}`;
  };

  const sign = marketing ? `${BRAND.signature}, ${BRAND.name}` : BRAND.name;
  const why = marketing ? `You get this because you have a ${BRAND.name} account.` : `This is about your ${BRAND.name} subscription.`;
  const footer = [
    escape(why),
    ...(marketing && postalAddress ? [escape(postalAddress)] : []),
    ...(marketing ? [`<a href="${unsubscribe}" style="color:#6b7280;">Unsubscribe</a>`] : []),
  ].join('<br>');

  return {
    from: marketing ? BRAND.from.marketing : BRAND.from.account,
    subject: email.subject.replace(/[\r\n]+/g, ' '),
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(email.subject)}</title></head>`
      + `<body style="margin:0;padding:0;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">`
      + `<div style="display:none;max-height:0;overflow:hidden;">${escape(email.preview)}${'&#847;&zwnj;&nbsp;'.repeat(40)}</div>`
      + `<div style="max-width:540px;margin:0 auto;padding:28px 20px;">`
      + `${HEADER}<p style="${P}">${escape(hello)}</p>${email.blocks.map(html).join('')}`
      + `<p style="${P}">${escape(sign)}</p>`
      + `<p style="margin:32px 0 0;padding-top:16px;border-top:1px solid #e5e7eb;font-size:12px;line-height:1.6;color:#6b7280;">${footer}</p>`
      + `</div></body></html>`,
    text: [hello, ...email.blocks.map(text), sign, '--', why, ...(marketing && postalAddress ? [postalAddress] : []), ...(marketing ? [`Unsubscribe: ${unsubscribe}`] : [])].join('\n\n'),
    // Gmail and Yahoo show their own Unsubscribe button for these, and send a POST to the address
    headers: marketing ? { 'List-Unsubscribe': `<${BRAND.site}/api/unsubscribe?t=${token}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : {},
  };
}
