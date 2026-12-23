import { siteConfig } from '@/lib/site';
import { buildPageMetadata } from '@/lib/seo';

export const metadata = buildPageMetadata({
  title: 'Privacy Policy — CostMyDish',
  description: 'How CostMyDish collects, uses, and protects your personal information.',
  pathname: '/privacy',
});

export default function PrivacyPage() {
  const { privacyEmail } = siteConfig;

  return (
    <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-extrabold text-text">Privacy Policy</h1>
      <p className="mt-2 text-sm text-text-secondary">Last updated: December 23, 2026</p>

      <div className="prose-legal mt-8 space-y-4 text-sm">
        <p>
          CostMyDish (&quot;we&quot;, &quot;us&quot;) respects your privacy. This policy explains what data we collect,
          why we collect it, and your choices when using our mobile app and website.
        </p>

        <h2>1. Information we collect</h2>
        <p><strong>Account information</strong></p>
        <ul>
          <li>Email address and password (via Supabase Auth)</li>
          <li>Optional display name</li>
          <li>Subscription status (free, Hobbyist or Business)</li>
        </ul>
        <p><strong>App data you provide</strong></p>
        <ul>
          <li>Ingredients, recipes, selling formats, and settings (currency, food cost targets)</li>
          <li>Ingredient price history when prices change</li>
          <li>Stock counts, nutrition and food label details you save on the website</li>
          <li>
            Receipts you scan on the website: we don&apos;t keep the picture or PDF. We record that a scan was made,
            when, whether it worked, how many lines it had and how much AI processing it used. The prices you confirm
            are saved in your library.
          </li>
          <li>
            Recipes you ask us to fill in with AI on the website: we don&apos;t keep the text, link, picture or PDF you give.
            We record that a recipe was read, when, from what kind of source, whether it worked, how many ingredients it had
            and how much AI processing it used. The dish is saved only when you save it.
          </li>
        </ul>
        <p><strong>Payment information</strong></p>
        <p>
          We do not collect or store payment card details. App purchases are handled by Apple App Store or
          Google Play (with RevenueCat managing app subscriptions), and website purchases by Dodo Payments, our
          Merchant of Record. We receive subscription status only.
        </p>
        <p><strong>Technical data</strong></p>
        <ul>
          <li>Device type and app version for support and stability</li>
          <li>
            How the website is used: the pages you open, what you click, the site that sent you here and your kind of device
            and browser. An ID stored in your browser joins these up. When you are signed in, they are linked to your
            account ID, name and email.
          </li>
          <li>Standard server logs from our hosting providers</li>
        </ul>

        <h2>2. How we use your information</h2>
        <ul>
          <li>Provide and sync your recipes and ingredients across devices</li>
          <li>Authenticate your account and enforce subscription features</li>
          <li>Calculate costs and display margins within the app</li>
          <li>Improve reliability and fix bugs</li>
          <li>Respond to support requests</li>
        </ul>
        <p>We do not sell your personal information to third parties.</p>

        <h2>3. Third-party services</h2>
        <p>We use trusted providers to operate CostMyDish:</p>
        <ul>
          <li><strong>Supabase</strong> — authentication, database, and file storage (data encrypted in transit)</li>
          <li><strong>PostHog</strong> — website usage statistics, so we can see what works and fix what doesn&apos;t</li>
          <li><strong>Vercel</strong> — hosts our website and keeps its server logs</li>
          <li><strong>RevenueCat</strong> — subscription management for purchases made in the app</li>
          <li><strong>Apple / Google</strong> — payment processing for subscriptions bought in the app</li>
          <li><strong>Dodo Payments</strong> — payment processing, tax, and invoicing for subscriptions bought on our website</li>
          <li>
            <strong>OpenAI</strong> — reads the receipts, invoices and recipes you choose to have read on our website, and suggests
            ingredients when you ask for them in the app or on the website. For a scan it receives the picture or PDF,
            so cover card numbers and other personal details first. For a recipe it receives the dish name, text, page,
            picture or PDF you give, the ingredient names in your library, and your country, currency and units. For suggestions it receives the dish name and
            category, ingredient names from your dish and library, and your country, currency and units. We don&apos;t send your
            name, email or account ID.
          </li>
        </ul>
        <p>
          If you speak a recipe instead of typing it, your browser turns your voice into text. Some browsers, such as Chrome,
          use their own online service for that. We receive only the text.
        </p>
        <p>Each provider has its own privacy policy governing their handling of data.</p>

        <h2>4. Data retention & deletion</h2>
        <p>
          We retain your data while your account is active. You may delete your account from the app Settings
          screen, which permanently removes your recipes, ingredients, and profile data from our systems,
          subject to short backup retention periods.
        </p>

        <h2>5. Security</h2>
        <p>
          We use industry-standard measures including HTTPS, row-level security on database tables so users
          only access their own data, and secure authentication tokens. No method of transmission over the
          internet is 100% secure; we cannot guarantee absolute security.
        </p>

        <h2>6. Your rights</h2>
        <p>Depending on your location, you may have the right to:</p>
        <ul>
          <li>Access or export your data</li>
          <li>Correct inaccurate information</li>
          <li>Delete your account and associated data</li>
          <li>Object to or restrict certain processing</li>
        </ul>
        <p>
          Contact us at{' '}
          <a href={`mailto:${privacyEmail}`} className="text-primary underline">{privacyEmail}</a>{' '}
          to exercise these rights.
        </p>

        <h2>7. Children</h2>
        <p>
          CostMyDish is not directed at children under 13. We do not knowingly collect personal information
          from children. Contact us if you believe a child has provided us data.
        </p>

        <h2>8. Changes to this policy</h2>
        <p>
          We may update this Privacy Policy periodically. The &quot;Last updated&quot; date at the top will
          reflect changes. Significant updates may be notified in-app.
        </p>

        <h2>9. Contact</h2>
        <p>
          Privacy questions:{' '}
          <a href={`mailto:${privacyEmail}`} className="text-primary underline">{privacyEmail}</a>
        </p>
      </div>
    </article>
  );
}
