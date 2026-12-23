import { CateringInvoice } from '@/components/CateringInvoice';
import { ToolArticle } from '@/components/ToolArticle';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/catering-invoice-template';
const TITLE = 'Catering Invoice Template and Quote Template (Free)';
const DESCRIPTION =
  'Bill an event by the guest: menu price, service charge, delivery, tax, deposit and balance add up for you. Save a PDF, print it blank or edit in Excel.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const FAQS = [
  {
    q: 'What should a catering invoice include?',
    a: 'Your business details, the customer, invoice number and dates, the event, guests × price per person, extra items, service charge, delivery, sales tax, what has been paid and the balance due with a payment date.',
  },
  {
    q: 'What is the difference between a catering quote and an invoice?',
    a: 'A quote comes before the event: it says what the job will cost and what deposit confirms it. An invoice asks for payment, usually after the final guest number is known, and takes off what was already paid.',
  },
  {
    q: 'Is a service charge the same as a tip?',
    a: 'Not usually. A service charge is a fee you set and add to the bill. A tip is the customer’s choice. Say clearly on the quote what the charge covers, so guests know whether to tip.',
  },
  {
    q: 'Do I add sales tax to catering?',
    a: 'Often yes, but states differ on whether delivery and service charges are taxed. Enter your rate and use the tick box to include or leave out those charges. Your state’s tax office has the rule.',
  },
  {
    q: 'Can I edit the template in Excel?',
    a: 'Yes. The download has a quote sheet and an invoice sheet with working formulas. Copy a sheet for each event.',
  },
];

export default function CateringInvoiceTemplatePage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Catering invoice template"
      eyebrow="Free · fill in, print or download"
      h1="Catering invoice template and quote, priced per person"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="catering-invoice-template"
      quickAnswer={{
        q: 'How do you write a catering invoice?',
        a: 'Multiply guests by the price per person, add extras, service charge, delivery and tax, then take off the deposit. This catering invoice template does the adding up: fill it in here and save a PDF, or download the Excel file.',
      }}
      tool={<CateringInvoice />}
      sections={[
        {
          h2: 'Catering invoice example with service charge and tax',
          formula: ['Total = guests × price per person + extras + service charge + delivery + sales tax', 'Balance due = total − paid so far'],
          table: {
            caption: '80 guests at $24, with example rates',
            head: ['Line', 'Working', 'Amount'],
            rows: [
              ['Menu', '80 × $24', '$1,920.00'],
              ['Service charge', '18% of $1,920', '$345.60'],
              ['Delivery and setup', 'Flat fee', '$75.00'],
              ['Sales tax', '7% of the menu only', '$134.40'],
              ['Total', 'Sum of the lines', '$2,475.00'],
              ['Deposit paid', '50% of the total', '−$1,237.50'],
              ['Balance due', '$2,475.00 − $1,237.50', '$1,237.50'],
            ],
          },
          body: ['The rates are examples. Use the service charge you agreed with the customer and the tax rate where the event takes place.'],
        },
        {
          h2: 'Catering quote template: win the job first',
          body: ['Choose “Quote” in the tool for a page with a deposit, a valid-until date and a line to sign. A good quote answers the questions a customer would otherwise have to email you about.'],
          list: [
            'What is on the menu, and what is included: plates, staff, clean-up',
            'Price per person, and the lowest guest number that price holds for',
            'When you need the final guest number',
            'How much deposit books the date',
            'How long the price is valid, since food prices move',
          ],
        },
        {
          h2: 'From quote to invoice in four steps',
          list: [
            'Send the quote and save the PDF',
            'Record the deposit when it arrives',
            'Update the guests to the final number',
            'Switch to “Invoice”, enter the deposit under “Paid so far” and send the balance',
          ],
          body: ['The page keeps the document you are working on in this browser, one at a time, and nothing is sent to us unless you save it in an account. Save the PDF of every quote and invoice, or use the Excel file with one sheet per event.'],
        },
        {
          h2: 'Is your price per person high enough?',
          body: ['An invoice only collects the price you chose. Before you quote, work out what the food, staff and travel cost you for that number of guests. In a CostMyDish account you can build the quote from dishes you have costed. Your profit shows next to each price, and the customer never sees it.'],
          links: [
            { href: '/catering-pricing-calculator', label: 'Catering pricing calculator: cost and price per person' },
            { href: '/recipe-converter', label: 'Scale each dish to the guest count' },
            { href: '/profit-margin-calculator', label: 'Check the margin on the job' },
            { href: '/how-to-calculate-food-cost', label: 'Food cost formulas' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
