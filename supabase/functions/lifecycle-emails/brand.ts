// Everything that belongs to one product: names, addresses and links. The rest of this folder can be copied to another product as it is;
// only this file, emails.ts and the database function email_due (who gets what, and when) are its own.

export const BRAND = {
  name: 'CostMyDish',
  site: 'https://www.costmydish.com',
  color: '#2d6a4f',
  // A PNG on our own site: Gmail shows neither SVG nor pictures inside the email. In the website's public folder, 120 px, shown at 40.
  logo: 'https://www.costmydish.com/email-logo.png',
  signature: 'Darsh',
  // Replies go back to the address an email came from. Both have an inbox in Resend.
  // Emails people need come from the main domain, everything else from hello., so a spam report there doesn't touch password resets.
  // Gmail's list cuts a sender name after about 20 characters.
  from: {
    marketing: 'CostMyDish <darsh@hello.costmydish.com>',
    account: 'CostMyDish <support@costmydish.com>',
  },
};

/** What is new, for the email to people whose plan ended. Only what came out after they left is shown. Add new things at the top. */
export const WHATS_NEW: { since: string; text: string }[] = [
  { since: '2026-12-26', text: 'Import your ingredient list from Excel or a CSV file' },
  { since: '2026-12-26', text: 'Food labels for home bakers in all 50 states' },
  { since: '2026-12-25', text: 'Paste a recipe the way you have it written, and we read the ingredients' },
];
