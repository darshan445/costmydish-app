'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';

function storageKey() {
  try {
    const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').hostname.split('.')[0];
    return ref ? `sb-${ref}-auth-token` : null;
  } catch {
    return null;
  }
}

const STORAGE_KEY = storageKey();

export const AUTH_CHANGE_EVENT = 'cmd-auth-change';

function subscribe(onChange) {
  window.addEventListener('storage', onChange);
  window.addEventListener(AUTH_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(AUTH_CHANGE_EVENT, onChange);
  };
}

/** Checks for a saved Supabase session without loading the Supabase client on marketing pages. */
export function hasSavedSession() {
  if (!STORAGE_KEY) return false;
  try {
    return Boolean(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return false;
  }
}

/** True in a browser with a saved session; false on the server and until then. */
export function useSignedIn() {
  return useSyncExternalStore(subscribe, hasSavedSession, () => false);
}

export function HeaderAccountLink() {
  const signedIn = useSignedIn();
  return (
    <Link
      href={signedIn ? '/dashboard' : '/login'}
      className="whitespace-nowrap text-sm font-semibold text-text-secondary transition hover:text-primary"
    >
      {signedIn ? 'Dashboard' : 'Sign in'}
    </Link>
  );
}

/** Main header button: "Start free on web" for visitors, "Open dashboard" once signed in. */
export function HeaderPrimaryCta() {
  const signedIn = useSignedIn();
  const className =
    'whitespace-nowrap rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark';
  if (signedIn) {
    return (
      <Link href="/dashboard" className={className}>
        Dashboard
      </Link>
    );
  }
  return (
    <Link href="/signup" className={className} data-cta-location="header">
      <span className="sm:hidden">Start free</span>
      <span className="hidden sm:inline">Start free on web</span>
    </Link>
  );
}

/** "Sign in" for visitors; hidden once signed in (the main button goes to the dashboard then). */
export function HeaderSignInLink({ className = '' }) {
  const signedIn = useSignedIn();
  if (signedIn) return null;
  return (
    <Link href="/login" className={`whitespace-nowrap text-sm font-semibold text-text-secondary transition hover:text-primary ${className}`}>
      Sign in
    </Link>
  );
}
