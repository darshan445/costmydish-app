'use client';

import { useEffect, useState } from 'react';
import { AUTH_CHANGE_EVENT } from '@/components/HeaderAccountLink';
import { identifyUser, resetAnalytics, track } from '@/lib/analytics';
import { getCurrency } from '@/lib/currency';
import { signupSourceMetadata } from '@/lib/signup-source';
import { siteConfig } from '@/lib/site';
import { getSupabase } from '@/lib/supabase';

export const MIN_PASSWORD_LENGTH = 6;
export const DASHBOARD_PATH = '/dashboard';
const EMAIL_PATTERN = /\S+@\S+\.\S+/;

/** "Continue with Google" shows only when NEXT_PUBLIC_GOOGLE_AUTH=on (the provider must be enabled in Supabase first). */
export const GOOGLE_AUTH_ENABLED = process.env.NEXT_PUBLIC_GOOGLE_AUTH === 'on';

/** Only same-site paths, so `?next=` can't send people to another domain after sign-in. */
export function safeNextPath(next) {
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//')) return DASHBOARD_PATH;
  return next;
}

export function emailError(email) {
  if (!email.trim()) return 'Email is required';
  if (!EMAIL_PATTERN.test(email.trim())) return 'Enter a valid email';
  return null;
}

export function passwordError(password) {
  if (!password) return 'Password is required';
  if (password.length < MIN_PASSWORD_LENGTH) return `At least ${MIN_PASSWORD_LENGTH} characters`;
  return null;
}

/** Plain-English message for a Supabase auth error — never the raw error text. */
export function friendlyAuthError(error) {
  const message = String(error?.message ?? '').toLowerCase();
  const code = String(error?.code ?? '').toLowerCase();
  if (message.includes('invalid login credentials') || code === 'invalid_credentials') {
    return 'Wrong email or password. Use the same details as the CostMyDish app.';
  }
  if (message.includes('already registered') || code === 'user_already_exists') {
    return 'An account with this email already exists. Sign in instead — it is the same account as the app.';
  }
  if (message.includes('email not confirmed') || code === 'email_not_confirmed') {
    return 'Please confirm your email first. Check your inbox for the link we sent.';
  }
  if (message.includes('rate limit') || message.includes('too many') || error?.status === 429) {
    return 'Too many attempts. Wait a minute and try again.';
  }
  if (
    message.includes('recovery email')
    || message.includes('sending email')
    || message.includes('error sending')
    || code === 'unexpected_failure'
  ) {
    return 'We couldn’t send the email right now. Please try again in a few minutes, or contact support@costmydish.com.';
  }
  if (message.includes('password should be') || code === 'weak_password') {
    return `Choose a stronger password (at least ${MIN_PASSWORD_LENGTH} characters).`;
  }
  if (message.includes('fetch') || message.includes('network')) {
    return 'Could not reach the server. Check your connection and try again.';
  }
  return 'Something went wrong. Please try again.';
}

function unitSystemFor(currencyCode) {
  if (currencyCode !== 'USD') return 'metric';
  const region = (navigator.language || '').split('-')[1];
  return !region || region.toUpperCase() === 'US' ? 'imperial' : 'metric';
}

/** Saves the visitor's currency to user_settings, as the app's signup does. Never blocks sign-up. */
async function saveStartingSettings(supabase, userId, currencyCode) {
  const currency = getCurrency(currencyCode);
  try {
    await supabase.from('user_settings').upsert(
      {
        user_id: userId,
        currency: currency.code,
        currency_symbol: currency.symbol,
        unit_system: unitSystemFor(currency.code),
      },
      { onConflict: 'user_id' },
    );
  } catch {
    // Settings default to USD; the user can change currency later
  }
}

/**
 * Creates the account, signs in and saves the visitor's currency to user_settings — the same
 * steps the app's signup runs. Returns { needsConfirmation } when the project requires email confirmation.
 * The first page they landed on, the referrer and UTM tags go into user metadata (signup_source…).
 */
export async function signUpWithEmail({ fullName, email, password, currencyCode }) {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { full_name: fullName.trim(), signup_platform: 'web', signup_method: 'email', ...signupSourceMetadata() },
      emailRedirectTo: `${siteConfig.url}/confirm`,
    },
  });
  if (error) throw error;

  let user = data.user;
  if (!data.session) {
    const signIn = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (signIn.error) {
      const code = String(signIn.error.code ?? '').toLowerCase();
      if (code === 'email_not_confirmed' || /not confirmed/i.test(signIn.error.message ?? '')) {
        track('signup_completed', { method: 'email', needs_confirmation: true });
        return { needsConfirmation: true };
      }
      throw signIn.error;
    }
    user = signIn.data.user;
  }

  if (user) {
    await saveStartingSettings(supabase, user.id, currencyCode);
    identifyUser(user);
  }
  track('signup_completed', { method: 'email', needs_confirmation: false });
  return { needsConfirmation: false };
}

/**
 * Sends the browser to Google; Supabase returns it to `returnPath` with the session in the URL hash.
 * Both /signup and /login call this; finishOAuthSignIn runs when the browser is back.
 */
export async function signInWithGoogle({ returnPath, intent }) {
  track(intent === 'signup' ? 'signup_started' : 'login_started', { method: 'google' });
  const url = new URL(returnPath, window.location.origin);
  url.searchParams.set('oauth', 'google');
  const { error } = await getSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: url.toString() },
  });
  if (error) throw error;
}

const NEW_ACCOUNT_WINDOW_MS = 10 * 60 * 1000;

/**
 * After the Google redirect: a brand-new account gets the same metadata and settings as an
 * email sign-up (signup source, platform, currency) and a signup_completed event.
 */
export async function finishOAuthSignIn(user, currencyCode) {
  if (!user) return;
  identifyUser(user);
  const isNew = Date.now() - new Date(user.created_at).getTime() < NEW_ACCOUNT_WINDOW_MS;
  if (!isNew || user.user_metadata?.signup_platform) {
    track('login_completed', { method: 'google' });
    return;
  }
  const supabase = getSupabase();
  try {
    await supabase.auth.updateUser({
      data: { signup_platform: 'web', signup_method: 'google', ...signupSourceMetadata() },
    });
  } catch {
    // Attribution is nice to have; the account works without it
  }
  await saveStartingSettings(supabase, user.id, currencyCode);
  track('signup_completed', { method: 'google' });
}

export async function signInWithEmail({ email, password }) {
  const { data, error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
  identifyUser(data.user);
  track('login_completed', { method: 'email' });
}

export async function sendPasswordReset(email) {
  const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${siteConfig.url}/reset-password`,
  });
  if (error) throw error;
}

// True from "Sign out" until the next sign-in, so the dashboard gate doesn't remember the page
// the user signed out from and send them back there after their next sign-in.
let signingOut = false;
export function signOutInProgress() {
  return signingOut;
}

export async function signOut() {
  signingOut = true;
  await getSupabase().auth.signOut();
  resetAnalytics();
}

/** Current Supabase session: { status: 'loading' | 'signedIn' | 'signedOut', user }. */
export function useAuthSession() {
  const [state, setState] = useState({ status: 'loading', user: null });

  useEffect(() => {
    let active = true;
    let subscription = null;

    async function start() {
      try {
        const supabase = getSupabase();
        subscription = supabase.auth.onAuthStateChange((_event, session) => {
          if (session) signingOut = false;
          if (active) setState({ status: session ? 'signedIn' : 'signedOut', user: session?.user ?? null });
          window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
        }).data.subscription;
        const { data } = await supabase.auth.getSession();
        if (active) setState({ status: data.session ? 'signedIn' : 'signedOut', user: data.session?.user ?? null });
      } catch {
        if (active) setState({ status: 'signedOut', user: null });
      }
    }
    start();

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  return state;
}
