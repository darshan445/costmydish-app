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
      <p className="mt-2 text-sm text-text-secondary">Last updated: December 28, 2026</p>

      <div className="prose-legal mt-8 space-y-4 text-sm">
        <p>
          CostMyDish (&quot;we&quot;, &quot;us&quot;) respects your privacy. This policy explains what data we collect,
          why we collect it, and your choices when using CostMyDish.
        </p>

        <h2>1. Information we collect</h2>
        <p><strong>Account information</strong></p>
        <ul>
          <li>Email address and password (via Supabase Auth)</li>
          <li>Optional display name</li>
          <li>If you sign in with Google or Apple: the name and email address they share with us. We never see that password</li>
          <li>Subscription status: which plan you have and until when</li>
        </ul>
        <p><strong>Data you provide</strong></p>
        <ul>
          <li>Ingredients, recipes, selling formats, and settings (currency, food cost targets)</li>
          <li>Ingredient price history when prices change</li>
          <li>Inventory counts, nutrition and food label details you save, also for recipes without prices</li>
          <li>
            Quotes and invoices you save, with what you type about your customer (such as a name, phone,
            email, address, date and notes), your business details, prices and costs. Only you can see them in your
            account. We don&apos;t contact your customers or send them anything. Delete a quote and it is removed from your account.
          </li>
          <li>
            Receipts you scan: we don&apos;t keep the picture or PDF. We record that a scan was made,
            when, whether it worked, how many lines it had and how much AI processing it used. The prices you confirm
            are saved in your library.
          </li>
        </ul>
        <p><strong>Payment information</strong></p>
        <p>
          We do not collect or store payment card details. Payments are handled by the App Store or Google Play (with
          RevenueCat managing those subscriptions), or by Dodo Payments, our Merchant of Record, depending on where you
          bought your plan. We receive subscription status only.
        </p>
        <p><strong>Technical data</strong></p>
        <ul>
          <li>Device type and app version for support and stability</li>
          <li>
            How CostMyDish is used: the pages and screens you open, what you click or tap, the site that sent you here and your
            kind of device and browser. An ID stored in your browser or app joins these up. When you are signed in, they are
            linked to your account ID, name and email.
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
          <li>
            Send you emails: account emails such as password resets, and tips, reminders and offers about CostMyDish. You can
            stop the second kind any time with the Unsubscribe link in them.
          </li>
        </ul>
        <p>We do not sell your personal information to third parties.</p>

        <h2>3. Third-party services</h2>
        <p>We use trusted providers to operate CostMyDish:</p>
        <ul>
          <li><strong>Supabase</strong> — authentication, database, and file storage (data encrypted in transit)</li>
          <li><strong>PostHog</strong> — usage statistics, so we can see what works and fix what doesn&apos;t</li>
          <li><strong>Resend</strong> — sends our emails and receives the ones you send us, with your name, email address and what the email is about</li>
          <li><strong>Vercel</strong> — hosts our pages and keeps their server logs</li>
          <li><strong>RevenueCat</strong> — manages subscriptions bought through the App Store or Google Play</li>
          <li><strong>Apple / Google</strong> — sign-in, if you choose it, and payment processing for subscriptions bought through their stores</li>
          <li><strong>Dodo Payments</strong> — payment processing, tax, and invoicing for subscriptions bought through Dodo</li>
          <li>
            <strong>OpenAI</strong>{' '}
            — reads the receipts, invoices and recipes you choose to have read, and suggests
            ingredients when you ask for them. For a scan it receives the picture or PDF,
            so cover card numbers and other personal details first. For a recipe it receives the text you wrote or pasted, which we don&apos;t keep. For suggestions
            it receives the dish name and category, ingredient names from your dish and library, and your country, currency and units. We don&apos;t send your
            name, email or account ID.
          </li>
        </ul>
        <p>Each provider has its own privacy policy governing their handling of data.</p>

        <h2>4. Data retention & deletion</h2>
        <p>
          We retain your data while your account is active. You may delete your account in
          Settings, which permanently removes your recipes, ingredients, and profile data from our systems,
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
