'use client';

import { PrintButton, quietButton, useToolTracking } from '@/components/ToolKit';
import { orderDocumentHtml } from '@/lib/order-doc';

const NOTES = `Price is per person for the menu above.
We need the final guest number 7 days before the event.
The date is booked once the deposit is paid.`;

/** A quote on paper: empty to write on, or filled in with the 40-guest example of the catering guide. */
export function CateringQuoteTemplate() {
  const { event } = useToolTracking('catering-quote-template', 'Catering quote template');
  const build = (blank) => orderDocumentHtml({
    heading: 'Catering quote',
    business: 'Your business name\nPhone, email',
    meta: [['Quote no.', '1'], ['Quote date', ''], ['Valid until', '']],
    fields: [['Customer', ''], ['Phone or email', ''], ['Event', 'Birthday lunch'], ['Event date', ''], ['Venue', ''], ['Guests', '40']],
    columns: ['Item', 'Guests or quantity', 'Price each', 'Total'],
    lines: [['Buffet lunch, staff and delivery included', '40', '$38.25', '$1,530.00']],
    sums: [['Total', '$1,530.00', true], ['Deposit (50%)', '$765.00'], ['Balance after deposit', '$765.00']],
    notesTitle: 'Notes',
    notes: NOTES,
    sign: true,
  }, { blank });
  return (
    <div className="flex flex-wrap gap-3">
      <PrintButton build={() => build(true)} title="Catering quote (blank)" event={event}>Print a blank quote</PrintButton>
      <PrintButton quiet build={() => build(false)} title="Catering quote (example)" event={event}>Print the example</PrintButton>
      <a href="/templates/catering-invoice-template.xlsx" download className={`inline-flex items-center ${quietButton}`}>Excel version</a>
    </div>
  );
}
