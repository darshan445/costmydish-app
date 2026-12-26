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
// The phone app only costs dishes. Labels, nutrition, receipts, packaging and time are on the website, with the same account.
const ON_WEBSITE = 'This is on our website. Sign in with the same email you use in the app, and your dishes are already there.';
const OPEN_APP = { button: 'Open the app', path: '/get?c=email' };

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
          ...(data.web ? [] : [{ p: ON_WEBSITE }]),
          { button: 'Check my price', path: data.dish_id ? `/dashboard/dishes/view?id=${data.dish_id}` : '/dashboard/dishes' },
          { p: 'Questions? Reply to this email. It comes to me.' },
        ],
      };
    }
    if (!data.web) {
      return {
        subject: 'Add one dish, see what it costs',
        preview: 'Start with something you already sell.',
        blocks: [
          { p: 'Welcome to CostMyDish. Start with one dish you already sell.' },
          { p: 'Open the app, add its ingredients and what you paid for them, and you’ll see what it costs you and what you keep from each sale.' },
          OPEN_APP,
          { p: 'Rather type on a computer? The same account works on our website, and there you can paste a whole recipe at once.' },
          { p: 'Stuck? Reply to this email. It comes to me.' },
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
        { p: 'Stuck? Reply to this email. It comes to me.' },
      ],
    };
  },

  first_recipe(data, variant) {
    if (variant === '2') {
      return {
        subject: 'What stopped you?',
        preview: 'One line is enough. I read every reply.',
        blocks: [
          { p: 'You signed up for CostMyDish a few days ago and haven’t saved a recipe yet. Was something confusing, was something missing, or was it just a busy week?' },
          { p: 'Reply with one line. I read every answer, and it tells me what to fix.' },
          data.web ? { link: 'Or try your first recipe again', path: '/dashboard/calculate' } : { link: 'Or open the app and try again', path: OPEN_APP.path },
        ],
      };
    }
    return {
      subject: 'Start with just 3 ingredients',
      preview: 'You don’t need your full price list to begin.',
      blocks: [
        { p: 'You don’t need your full price list to begin.' },
        { p: 'Pick one thing you sell and enter the three ingredients you spend the most on, such as butter, chocolate and eggs. You’ll get a first idea of what it costs to make. Add the rest when you have time.' },
        data.web ? { button: 'Cost my first recipe', path: '/dashboard/calculate' } : OPEN_APP,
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
        ...(data.web ? [] : [{ p: ON_WEBSITE }]),
        { button: 'Make my label', path: data.dish_id ? `/dashboard/dishes/label?id=${data.dish_id}` : '/dashboard/labels' },
        { link: 'Need Nutrition Facts too? Make them from the same recipe', path: data.dish_id ? `/dashboard/dishes/nutrition?id=${data.dish_id}` : '/dashboard/nutrition' },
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
          { p: 'To see the plans, open the CostMyDish app and tap **Choose a plan** in Settings.' },
          OPEN_APP,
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
        { p: 'To add the next one you need a paid plan. Open the CostMyDish app and tap **Choose a plan** in Settings.' },
        OPEN_APP,
        { p: 'Your 3 recipes stay in your account either way.' },
      ],
    };
  },

  paid(data) {
    const plan = PLAN_NAMES[data.tier === 'hobbyist' && data.web_billing ? 'starter' : data.tier ?? ''];
    const thanks = `Thank you for subscribing${plan ? ` to CostMyDish ${plan}` : ''}.`;
    if (!data.web_billing) {
      return {
        subject: 'Do these 2 things first',
        preview: thanks,
        blocks: [
          { p: `${thanks} Two things will get you the most from it:` },
          { list: [
            '**In the app, check your ingredient prices.** Change one, and every dish that uses it changes too.',
            '**Sign in on our website too.** Your plan also covers receipt scans, food labels and Nutrition Facts there. Use the same email as in the app, and your dishes are already there.',
          ] },
          { button: 'Open the website', path: '/dashboard' },
          { p: 'You can change or cancel your plan any time in the App Store or Google Play.' },
          { p: 'If anything is unclear, reply to this email.' },
        ],
      };
    }
    return {
      subject: 'Do these 2 things first',
      preview: thanks,
      blocks: [
        { p: `${thanks} Two things will make your numbers right from today:` },
        { list: [
          '**Scan your last grocery receipt.** It updates your ingredient prices, and every recipe that uses them.',
          '**Open your best seller and add packaging and your time.** Then you see what you really keep from each sale.',
        ] },
        { button: 'Scan a receipt', path: '/dashboard/library/scan' },
        { p: 'You can change or cancel your plan any time in Settings on the website.' },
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
        ...(data.web ? [
          { p: 'Scan your latest receipt. The prices update, and so does the cost of every recipe that uses them.' },
          { button: 'Scan a receipt', path: '/dashboard/library/scan' },
        ] : [
          { p: 'Open the app and change the prices that moved. Every dish that uses them changes too.' },
          OPEN_APP,
          { link: 'Or scan a receipt on our website, with the same email', path: '/dashboard/library/scan' },
        ]),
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
        ...(news.length > 1 ? [{ p: data.web ? 'Since then we added:' : 'Since then we added this on our website, for the same account:' }, { list: news.map((item) => item.text) }] : [{ p: 'If prices have moved since then, a look at your best seller will tell you whether it still earns what you think.' }]),
        data.web ? { button: 'See my recipes', path: '/dashboard/dishes' } : OPEN_APP,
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

/** Every email with made-up people, as website and as app users get them: for the test emails and for reading them all. */
const COOKIES = { dish: 'Brown Sugar Cookies' };
const DISHES = { dishes: ['Brown Sugar Cookies', 'Lemon Bars', 'Carrot Cake'] };
const CASES: { kind: string; variant: string; about: string; data?: Data; account?: true }[] = [
  { kind: 'welcome', variant: 'empty', about: '1. Welcome, no recipe yet' },
  { kind: 'welcome', variant: 'recipe', about: '1. Welcome, has a recipe', data: COOKIES },
  { kind: 'first_recipe', variant: '1', about: '2a. Day 2, still no recipe' },
  { kind: 'first_recipe', variant: '2', about: '2b. Day 5, still no recipe' },
  { kind: 'label', variant: '', about: '3. Two days after the first recipe', data: COOKIES },
  { kind: 'limit', variant: '1', about: '4a. Free limit reached', data: DISHES },
  { kind: 'limit', variant: '2', about: '4b. Free limit, 5 days later' },
  { kind: 'paid', variant: '', about: '5. Just subscribed', account: true },
  { kind: 'prices', variant: '', about: '6. Subscriber, 21 days without a change' },
  { kind: 'winback', variant: '', about: '7. Plan ended 30 days ago', data: { ended_at: '2027-01-14T10:00:00Z' } },
];
export const EXAMPLES = [true, false].flatMap((web) => CASES.map(({ kind, variant, about, data, account }) => ({
  kind, variant, marketing: !account, about: `${about} (${web ? 'website' : 'phone app'})`, app: !web,
  data: { name: 'Sarah Miller', web, web_billing: web, tier: 'hobbyist', ...data } as Data,
})));
