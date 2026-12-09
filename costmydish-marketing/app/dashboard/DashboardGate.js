'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, use, useEffect } from 'react';
import { AuthLoading } from '@/components/AuthShell';
import { identifyUser } from '@/lib/analytics';
import { signOutInProgress, useAuthSession } from '@/lib/web-auth';
import { DashboardShell } from './DashboardShell';

const DashboardUserContext = createContext(null);

/** Dashboard pages worth returning to after sign-in: a dish to save, a plan to pick, a shared dish link. */
const RETURN_AFTER_SIGN_IN = /^\/dashboard\/(calculate|settings|dishes\/(view|edit))\/?$/;

/** Signed-in Supabase user for pages inside /dashboard. */
export function useDashboardUser() {
  return use(DashboardUserContext);
}

/** Sends signed-out visitors to /login and comes back here after they sign in. */
export function DashboardGate({ getApp, children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, user } = useAuthSession();

  useEffect(() => {
    if (status !== 'signedOut') return;
    // Signing out: the shell sends them to /login itself, with no page to come back to
    if (signOutInProgress()) return;
    // Only links with a purpose come back after sign-in (with their query, e.g. /dashboard/settings?upgrade=hobbyist);
    // everything else starts on the dashboard home
    router.replace(RETURN_AFTER_SIGN_IN.test(pathname) ? `/login?next=${encodeURIComponent(pathname + window.location.search)}` : '/login');
  }, [status, pathname, router]);

  useEffect(() => {
    if (status === 'signedIn') identifyUser(user);
  }, [status, user]);

  if (status !== 'signedIn' || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <AuthLoading label={status === 'signedOut' ? 'Taking you to sign in…' : 'Loading your account…'} />
      </div>
    );
  }

  return (
    <DashboardUserContext value={user}>
      <DashboardShell user={user} getApp={getApp}>{children}</DashboardShell>
    </DashboardUserContext>
  );
}
