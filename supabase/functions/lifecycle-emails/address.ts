// People sign up without confirming their email, so some addresses can't exist (gmail.con). Sending to those hurts how Gmail sees us.

const TYPOS = new Set([
  'gmai.com', 'gmial.com', 'gamil.com', 'gmal.com', 'gmil.com', 'gmail.co', 'gmail.cm', 'gmail.om', 'gmail.net', 'gmaill.com', 'gmsil.com', 'gnail.com', 'gmali.com', 'gmaul.com',
  'yahoo.cm', 'yahoo.co', 'yaho.com', 'yahooo.com', 'yhoo.com', 'hotmal.com', 'hotmial.com', 'hotmail.co', 'hotmail.cm', 'hotmai.com', 'outlok.com', 'outlook.co', 'iclod.com', 'icloud.co', 'icoud.com',
]);

type Lookup = (domain: string, type: 'MX' | 'A') => Promise<{ Status: number; Answer?: { type: number; data: string }[] }>;

const dns: Lookup = async (domain, type) => {
  const response = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(4000) });
  if (!response.ok) throw new Error(`DNS ${response.status}`);
  return response.json();
};

/** Why an address can't get mail, or null. When the lookup itself fails the address gets the benefit of the doubt. */
export function addressChecker(lookup: Lookup = dns) {
  const known = new Map<string, Promise<string | null>>();
  const check = async (domain: string) => {
    if (TYPOS.has(domain)) return `typo in ${domain}`;
    try {
      const mx = await lookup(domain, 'MX');
      if (mx.Status === 3) return `${domain} does not exist`;
      if (mx.Status !== 0) return null;
      const servers = (mx.Answer ?? []).filter((answer) => answer.type === 15);
      // "0 ." is how a domain says it takes no mail
      if (servers.length) return servers.every((answer) => /^\d+ \.$/.test(answer.data)) ? `${domain} takes no mail` : null;
      const a = await lookup(domain, 'A');
      return a.Status === 0 && !a.Answer?.length ? `${domain} takes no mail` : null;
    } catch {
      return null;
    }
  };
  return (email: string): Promise<string | null> => {
    const match = /^[^\s@,<>"]+@([a-z0-9.-]+\.[a-z]{2,})$/i.exec(email.trim());
    if (!match) return Promise.resolve('not an email address');
    const domain = match[1].toLowerCase();
    if (!known.has(domain)) known.set(domain, check(domain));
    return known.get(domain)!;
  };
}
