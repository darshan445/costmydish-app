import { BRAND, WHATS_NEW } from './brand.ts';

// The words of every email. One email has one job and one button.
// data comes from the database function email_due: name, web (signed up on the website), and per email the recipe or plan it is about.

export type Data = {
  name?: string | null; web?: boolean; dish?: string | null; dish_id?: string | null; dishes?: string[] | null;
  tier?: string; web_billing?: boolean; ended_at?: string;
};
/** p: a paragraph · list: bullet points · button: the one thing to do · link: a quieter second way. **bold** works in texts. */
export type Block = { p: string } | { list: string[] } | { button: string; path: string } | { link: string; path: string };
export type Email = { subject: string; preview: string; blocks: Block[] };

const PLAN_NAMES: Record<string, string> = { starter: 'Starter', hobbyist: 'Hobbyist', business: 'Business' };
// The same prices as lib/plans.js on the website (a test compares them)
export const PRICES = { starter: ['$7.99', '$71.99'], business: ['$19.99', '$179.99'] };

/** "Sarah" from what someone typed as their name, or nothing when it doesn't look like a first name. */
export function firstName(full?: string | null) {
  const word = (full ?? '').trim().split(/\s+/)[0] ?? '';
  if (!/^\p{L}[\p{L}'’-]{1,19}$/u.test(word)) return '';
  return word === word.toLowerCase() || word === word.toUpperCase() ? word[0].toUpperCase() + word.slice(1).toLowerCase() : word;
}
const dishName = (name?: string | null) => (name ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
const withWord = (dish: string) => (/\brecipe$/i.test(dish) ? dish : `${dish} recipe`);
const joined = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const SAME_LOGIN = 'This part is on the website. Sign in with the same email you use in the app.';

const EMAILS: Record<string, (data: Data, variant: string) => Email> = {
  welcome(data, variant) {
    const dish = dishName(data.dish);
    if (variant === 'recipe' && dish) {
      return {
        subject: `Your ${withWord(dish)} is saved. Is the price right?`,
        preview: 'Two costs are easy to miss: packaging and your own time.',
        blocks: [
          { p: `Welcome to CostMyDish. Your ${withWord(dish)} is saved in your account.` },
          { p: 'Before you trust the price, check two costs that are easy to miss: **packaging** and **your own time**. Add both and you’ll see what you really keep from each sale.' },
          { button: 'Check my price', path: data.dish_id ? `/dashboard/dishes/view?id=${data.dish_id}` : '/dashboard/dishes' },
          ...(data.web ? [] : [{ p: SAME_LOGIN }]),
          { p: 'Questions? Reply to this email. It comes to me.' },
        ],
      };
    }
    return {
      subject: 'Paste one recipe, see what it costs',
      preview: 'Start with something you already sell.',
      blocks: [
        { p: 'Welcome to CostMyDish. Start with one recipe you already sell.' },
        { p: 'Paste it the way you have it written. We’ll read the ingredients and amounts, you add what you paid, and you’ll see what each piece costs you.' },
        { button: 'Paste my recipe', path: '/dashboard/calculate' },
        ...(data.web ? [] : [{ p: SAME_LOGIN }]),
        { p: 'Stuck? Reply to this email. It comes to me.' },
      ],
    };
  },

  first_recipe(_data, variant) {
    if (variant === '2') {
      return {
        subject: 'What stopped you?',
        preview: 'One line is enough. I read every reply.',
        blocks: [
          { p: 'You signed up for CostMyDish a few days ago and haven’t saved a recipe yet. Was something confusing, was something missing, or was it just a busy week?' },
          { p: 'Reply with one line. I read every answer, and it tells me what to fix.' },
          { link: 'Or try your first recipe again', path: '/dashboard/calculate' },
        ],
      };
    }
    return {
      subject: 'Start with just 3 ingredients',
      preview: 'You don’t need your full price list to begin.',
      blocks: [
        { p: 'You don’t need your full price list to begin.' },
        { p: 'Pick one thing you sell and enter the three ingredients you spend the most on, such as butter, chocolate and eggs. You’ll get a first idea of what it costs to make. Add the rest when you have time.' },
        { button: 'Cost my first recipe', path: '/dashboard/calculate' },
      ],
    };
  },

  label(data) {
    const dish = dishName(data.dish) || 'recipe';
    return {
      subject: `Print a label for your ${dish}`,
      preview: 'Your ingredients are already saved, so most of it is filled in.',
      blocks: [
        { p: `If you sell your ${dish} packed, it probably needs a label. Your ingredients are already saved, so most of it is filled in for you.` },
        { p: 'The label lists the ingredients by weight and the allergens, with your business name. Check it against the rules where you sell before you print.' },
        { button: 'Make my label', path: data.dish_id ? `/dashboard/dishes/label?id=${data.dish_id}` : '/dashboard/labels' },
        { link: 'Need Nutrition Facts too? Make them from the same recipe', path: data.dish_id ? `/dashboard/dishes/nutrition?id=${data.dish_id}` : '/dashboard/nutrition' },
        ...(data.web ? [] : [{ p: SAME_LOGIN }]),
      ],
    };
  },

  limit(data, variant) {
    const [starter, starterYear] = PRICES.starter;
    const [business, businessYear] = PRICES.business;
    if (variant === '2') {
      return data.web ? {
        subject: 'Which CostMyDish plan fits you?',
        preview: 'Up to 10 recipes, or more than that.',
        blocks: [
          { p: 'You’re still at the 3 recipes of the Free plan. A quick way to choose:' },
          { list: [
            `**You sell up to 10 different things:** Starter, ${starter} a month`,
            `**You sell more, or need Nutrition Facts for every recipe:** Business, ${business} a month`,
          ] },
          { p: `Paying yearly costs less: ${starterYear} for Starter, ${businessYear} for Business.` },
          { button: 'Choose my plan', path: '/dashboard/settings?upgrade=starter' },
          { p: 'Not ready? Your 3 recipes stay free. This is the last email about it.' },
        ],
      } : {
        subject: 'Still need more than 3 recipes?',
        preview: 'Your 3 recipes stay free either way.',
        blocks: [
          { p: 'You’re still at the 3 recipes of the Free plan. With a paid plan you can cost everything you sell, and see which items earn the most.' },
          { p: 'To see the plans, open the CostMyDish app and tap **Upgrade** in Settings.' },
          { button: 'Open the app', path: '/get?c=email-limit' },
          { p: 'Not ready? Your 3 recipes stay free. This is the last email about it.' },
        ],
      };
    }
    const dishes = (data.dishes ?? []).map(dishName).filter(Boolean);
    const start = { p: `You’ve saved ${dishes.length === 3 ? joined(dishes) : '3 recipes'}. That’s all the Free plan holds.` };
    return data.web ? {
      subject: 'You’ve used your 3 free recipes',
      preview: 'What you can do for the fourth one.',
      blocks: [
        start,
        { p: 'To add the next one, pick a plan:' },
        { list: [`**Starter:** 10 recipes, ${starter} a month`, `**Business:** unlimited recipes, ${business} a month`] },
        { button: 'See the plans', path: '/dashboard/settings?upgrade=starter' },
        { p: 'Your 3 recipes stay in your account either way.' },
      ],
    } : {
      subject: 'You’ve used your 3 free recipes',
      preview: 'What you can do for the fourth one.',
      blocks: [
        start,
        { p: 'To add the next one you need a paid plan. Open the CostMyDish app and tap **Upgrade** in Settings to see them.' },
        { button: 'Open the app', path: '/get?c=email-limit' },
        { p: 'Your 3 recipes stay in your account either way.' },
      ],
    };
  },

  paid(data) {
    const plan = PLAN_NAMES[data.tier === 'hobbyist' && data.web_billing ? 'starter' : data.tier ?? ''];
    return {
      subject: 'Do these 2 things first',
      preview: `Thank you for subscribing${plan ? ` to CostMyDish ${plan}` : ''}.`,
      blocks: [
        { p: `Thank you for subscribing${plan ? ` to CostMyDish ${plan}` : ''}. Two things will make your numbers right from today:` },
        { list: [
          '**Scan your last grocery receipt.** It updates your ingredient prices, and every recipe that uses them.',
          '**Open your best seller and add packaging and your time.** Then you see what you really keep from each sale.',
        ] },
        { button: 'Scan a receipt', path: '/dashboard/library/scan' },
        ...(data.web_billing
          ? [{ p: 'You can change or cancel your plan any time in Settings on the website.' }]
          : [{ p: `${SAME_LOGIN} You can change or cancel your plan any time in the App Store or Google Play.` }]),
        { p: 'If anything is unclear, reply to this email.' },
      ],
    };
  },

  prices(data) {
    return {
      subject: 'Have your ingredient prices gone up?',
      preview: 'Your recipes still use the prices from 3 weeks ago.',
      blocks: [
        { p: 'Nothing has changed in your CostMyDish account for 3 weeks. If you pay more for butter or eggs now, your recipes still use the old price.' },
        { p: 'Scan your latest receipt. The prices update, and so does the cost of every recipe that uses them.' },
        { button: 'Scan a receipt', path: '/dashboard/library/scan' },
        ...(data.web ? [] : [{ p: SAME_LOGIN }]),
      ],
    };
  },

  winback(data) {
    const news = WHATS_NEW.filter((item) => data.ended_at && item.since > data.ended_at.slice(0, 10)).slice(0, 3);
    return {
      subject: news.length > 1 ? 'What’s new since you left' : 'Your recipes are still here',
      preview: 'Your recipes and prices are where you left them.',
      blocks: [
        { p: 'Your CostMyDish plan ended a month ago. Your recipes and ingredient prices are still in your account.' },
        ...(news.length > 1 ? [{ p: 'Since then we added:' }, { list: news.map((item) => item.text) }] : [{ p: 'If prices have moved since then, a look at your best seller will tell you whether it still earns what you think.' }]),
        { button: 'See my recipes', path: '/dashboard/dishes' },
        { p: 'Did something not work for you? Reply and tell me. I’d like to know.' },
      ],
    };
  },
};

export const KINDS = Object.keys(EMAILS);

export function writeEmail(kind: string, variant: string, data: Data): Email {
  if (!Object.hasOwn(EMAILS, kind)) throw new Error(`Unknown email: ${kind}`);
  return EMAILS[kind](data, variant);
}

/** Every email once with made-up people, for the test emails and for reading them all. */
const SARAH = { name: 'Sarah Miller', web: true };
const COOKIES = { dish: 'Brown Sugar Cookies' };
export const EXAMPLES: { kind: string; variant: string; marketing: boolean; data: Data; about: string }[] = [
  { kind: 'welcome', variant: 'empty', marketing: true, about: '1. Welcome, no recipe yet', data: SARAH },
  { kind: 'welcome', variant: 'recipe', marketing: true, about: '1. Welcome, has a recipe', data: { ...SARAH, ...COOKIES } },
  { kind: 'first_recipe', variant: '1', marketing: true, about: '2a. Day 2, still no recipe', data: SARAH },
  { kind: 'first_recipe', variant: '2', marketing: true, about: '2b. Day 5, still no recipe', data: SARAH },
  { kind: 'label', variant: '', marketing: true, about: '3. Two days after the first recipe', data: { ...SARAH, ...COOKIES } },
  { kind: 'limit', variant: '1', marketing: true, about: '4a. Free limit reached (website)', data: { ...SARAH, dishes: ['Brown Sugar Cookies', 'Lemon Bars', 'Carrot Cake'] } },
  { kind: 'limit', variant: '2', marketing: true, about: '4b. Free limit, 5 days later (website)', data: SARAH },
  { kind: 'limit', variant: '1', marketing: true, about: '4a. Free limit reached (phone app)', data: { ...SARAH, web: false, dishes: ['Brown Sugar Cookies', 'Lemon Bars', 'Carrot Cake'] } },
  { kind: 'limit', variant: '2', marketing: true, about: '4b. Free limit, 5 days later (phone app)', data: { ...SARAH, web: false } },
  { kind: 'paid', variant: '', marketing: false, about: '5. Just subscribed', data: { ...SARAH, tier: 'hobbyist', web_billing: true } },
  { kind: 'prices', variant: '', marketing: true, about: '6. Subscriber, 21 days without a change', data: SARAH },
  { kind: 'winback', variant: '', marketing: true, about: '7. Plan ended 30 days ago', data: { ...SARAH, ended_at: '2027-01-14T10:00:00Z' } },
];
