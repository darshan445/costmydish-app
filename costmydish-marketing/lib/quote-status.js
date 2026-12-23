/** Words and colours of a quote's status. An invoice that was accepted is simply not paid yet. */
const TONES = {
  draft: 'bg-surface-alt text-text-secondary border-border', sent: 'bg-sky-50 text-sky-800 border-sky-200', accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  declined: 'bg-red-50 text-red-700 border-red-200', paid: 'bg-emerald-50 text-emerald-700 border-emerald-200', unpaid: 'bg-amber-50 text-amber-800 border-amber-200',
};
export const STATUS_OPTIONS = {
  quote: [['draft', 'Draft'], ['sent', 'Sent'], ['accepted', 'Accepted'], ['declined', 'Declined']],
  invoice: [['draft', 'Draft'], ['sent', 'Sent'], ['accepted', 'Not paid yet'], ['paid', 'Paid']],
};
export const statusText = (kind, status) => (STATUS_OPTIONS[kind].find(([value]) => value === status) ?? [status, status])[1];
export const statusTone = (kind, status) => TONES[kind === 'invoice' && status === 'accepted' ? 'unpaid' : status];
