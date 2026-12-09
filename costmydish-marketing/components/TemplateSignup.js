'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { track } from '@/lib/analytics';
import { rememberSignupEmail } from '@/lib/signup-prefill';
import { emailError } from '@/lib/web-auth';

const NEXT = '/dashboard?template=1';

/**
 * Optional path next to the template download: enter an email, create a free account, and find the
 * template (plus the auto-updating online version) in the dashboard. The email is handed to /signup
 * through sessionStorage, never the URL.
 */
export function TemplateSignup() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  function submit(event) {
    event.preventDefault();
    const problem = emailError(email);
    setError(problem ?? '');
    if (problem) return;
    rememberSignupEmail(email.trim());
    track('signup_cta_clicked', { location: 'template-email', page: window.location.pathname });
    router.push(`/signup?next=${encodeURIComponent(NEXT)}`);
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 rounded-2xl border border-border bg-surface p-5" data-cta-location="template-email">
      <p className="text-sm font-bold text-text">Or keep the template in a free account</p>
      <p className="mt-1 text-xs leading-relaxed text-text-secondary">
        Create a free CostMyDish account with your email: the template waits in your dashboard, next to an online version
        that updates every recipe when a price changes.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="template-email" className="sr-only">Email</label>
        <input
          id="template-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          aria-invalid={error ? true : undefined}
          className={`min-h-11 w-full rounded-full border bg-surface px-5 text-sm text-text outline-none focus:ring-2 ${error ? 'border-red-400 focus:ring-red-100' : 'border-border focus:border-primary focus:ring-primary/20'}`}
        />
        <button type="submit" className="min-h-11 shrink-0 rounded-full bg-primary px-6 text-sm font-bold text-white shadow-md transition hover:bg-primary-dark">
          Get it with a free account
        </button>
      </div>
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
    </form>
  );
}
