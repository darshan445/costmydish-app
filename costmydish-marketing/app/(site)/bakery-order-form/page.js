import { BakeryOrderForm } from '@/components/BakeryOrderForm';
import { ToolArticle } from '@/components/ToolArticle';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/bakery-order-form';
const TITLE = 'Bakery Order Form Template: Free Cake Order Form';
const DESCRIPTION =
  'Take cake orders with every detail in one place: date, flavours, allergies, price, deposit and balance. Fill in on screen, print blank or edit in Excel.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const FAQS = [
  {
    q: 'What should a cake order form include?',
    a: 'Customer name and contact, date and time needed, pickup or delivery, servings, size, flavour, filling, frosting, colours, message, allergies, price, deposit, balance and your order terms. Leave space for a signature.',
  },
  {
    q: 'How much deposit should I ask for a custom cake?',
    a: 'Enough to cover the ingredients and time you would lose if the customer cancels. The form starts at 50% as an example. Change it to what suits your orders.',
  },
  {
    q: 'Is this a legal contract?',
    a: 'No. It is an order form with simple terms that you can edit. It records what was agreed, which helps avoid arguments. For large orders or weddings, ask a local lawyer to check your terms.',
  },
  {
    q: 'Can I print a blank order form?',
    a: 'Yes. Choose “Print a blank form” and keep a stack by the phone or on your market stall. You can also save it as a PDF from the print window.',
  },
  {
    q: 'Do I charge sales tax on cakes?',
    a: 'It depends on your state and on how the food is sold. The form adds tax at the rate you enter, on the items. Check the rules with your state’s tax office.',
  },
];

export default function BakeryOrderFormPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Bakery order form"
      eyebrow="Free · fill in, print or download"
      h1="Bakery order form and invoice for custom cakes"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="bakery-order-form"
      quickAnswer={{
        q: 'How do I take a cake order without missing anything?',
        a: 'Use the same form every time. This bakery order form asks for the date, size, flavours, colours, message and allergies, then adds up the price, the deposit and what is left to pay. Fill it in here and save it as a PDF, or print it blank.',
      }}
      tool={<BakeryOrderForm />}
      sections={[
        {
          h2: 'What to write on a custom cake order form',
          table: {
            caption: 'Questions that prevent most mix-ups',
            head: ['Ask', 'Why it matters'],
            rows: [
              ['Date, time, pickup or delivery', 'A right cake on the wrong day is still a refund'],
              ['Servings', 'Sets the size and tiers, and so the price'],
              ['Flavour, filling and frosting', 'Fillings change the cost and how the cake must be stored'],
              ['Colours, theme and a photo', 'Ask for a picture: “blush pink” means different things'],
              ['Exact message', 'Have the customer write it, with the spelling they want'],
              ['Allergies', 'Ask every time, even for regular customers'],
              ['Price, deposit and balance', 'Both sides know what is owed, and when'],
            ],
          },
        },
        {
          h2: 'Cake order form template: three ways to use it',
          items: [
            { h3: 'On screen', body: 'Fill it in while you talk to the customer, then save the PDF and send it to them. The totals add up as you type, and the form is kept in this browser until you clear it.' },
            { h3: 'On paper', body: 'Print the blank cake order form for markets, phone orders and a shop counter.' },
            { h3: 'In Excel or Google Sheets', body: 'Download the file, add your bakery’s name once, and copy the sheet for each order. The deposit and balance are formulas.' },
          ],
        },
        {
          h2: 'Bakery invoice template: when the order is done',
          formula: ['Balance due = items + delivery + sales tax − paid so far'],
          body: [
            'Switch the document to “Invoice” to turn the same details into a bill. Enter the deposit under “Paid so far”, and the balance updates.',
            'Example: a $180 cake and 24 cupcakes at $3.50 come to $264. Add $25 delivery and 8% tax on the items ($21.12) for a total of $310.12. After a 50% deposit of $155.06, the balance is $155.06.',
          ],
        },
        {
          h2: 'Order terms, or a cake contract template?',
          body: [
            'Many people look for a cake contract template when they mean clear terms: when the deposit is due, how late changes can be made and what happens if someone cancels. The form has a short example of each. Edit them to match how you work.',
            'This is general information, not legal advice. The terms are not a reviewed contract.',
          ],
        },
        {
          h2: 'Get the price right before you write it down',
          body: ['The form adds up what you charge. It can’t tell you if the price covers your butter, boxes and time. Work that out first. In a CostMyDish account you can make a quote from recipes you have costed and see the profit on each item. The customer only sees the price.'],
          links: [
            { href: '/bakery-pricing-calculator', label: 'Bakery pricing calculator: ingredients, time and packaging' },
            { href: '/pricing/cheesecake', label: 'What a cheesecake costs to make' },
            { href: '/food-label-maker', label: 'Print ingredient and allergen stickers for the box' },
            { href: '/recipe-converter', label: 'Scale your cake recipe to the servings ordered' },
            { href: '/catering-invoice-template', label: 'Dessert table for an event? Use the catering invoice' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
