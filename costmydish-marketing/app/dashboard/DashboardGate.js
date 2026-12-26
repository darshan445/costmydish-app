'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, use, useEffect } from 'react';
import { AuthLoading } from '@/components/AuthShell';
import { identifyUser } from '@/lib/analytics';
import { noteWebsiteUse, useAuthSession } from '@/lib/web-auth';
import { DashboardShell } from './DashboardShell';

const DashboardUserContext = createContext(null);

/** Signed-in Supabase user for pages inside /dashboard. */
export function useDashboardUser() {
  return use(DashboardUserContext);
}

/** Sends signed-out visitors to /login and comes back here after they sign in. */
export function DashboardGate({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, user } = useAuthSession();

  useEffect(() => {
    // Keep the query too, so links like /dashboard/settings?upgrade=hobbyist still work after sign-in
    if (status === 'signedOut') router.replace(`/login?next=${encodeURIComponent(pathname + window.location.search)}`);
  }, [status, pathname, router]);

  useEffect(() => {
    if (status === 'signedIn') identifyUser(user);
  }, [status, user]);

  const userId = user?.id;
  useEffect(() => {
    if (status === 'signedIn' && userId) noteWebsiteUse(userId);
  }, [status, userId]);

  if (status !== 'signedIn' || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <AuthLoading label={status === 'signedOut' ? 'Taking you to sign in…' : 'Loading your account…'} />
      </div>
    );
  }

  return (
    <DashboardUserContext value={user}>
      <DashboardShell user={user}>{children}</DashboardShell>
    </DashboardUserContext>
  );
}
