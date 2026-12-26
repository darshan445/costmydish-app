'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AuthButton, AuthMessage, AuthShell } from '@/components/AuthShell';

const STILL = 'You’ll still get password resets and emails about payments.';

export function UnsubscribeClient({ supportEmail }) {
  const params = useSearchParams();
  const [token] = useState(() => params.get('t') ?? '');
  const [state, setState] = useState(token ? 'ask' : 'link'); // ask | off | on | link
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  // The link is personal, so it doesn't stay in the address bar
  useEffect(() => {
    if (token) window.history.replaceState(null, '', '/unsubscribe');
  }, [token]);

  async function change(undo) {
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch(`/api/unsubscribe?t=${encodeURIComponent(token)}${undo ? '&undo=1' : ''}`, { method: 'POST' });
      if (response.ok) setState(undo ? 'on' : 'off');
      else if (response.status === 404) setState('link');
      else setFailed(true);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }

  if (state === 'link') {
    return (
      <AuthShell title="This link doesn’t work" description={`Open the Unsubscribe link in one of our emails again, or write to ${supportEmail} and we’ll take you off the list.`}>
        <AuthButton href="/">Go to CostMyDish</AuthButton>
      </AuthShell>
    );
  }

  const error = failed ? <AuthMessage>That didn’t work. Check your connection and try again.</AuthMessage> : null;
  if (state === 'off') {
    return (
      <AuthShell title="You’re unsubscribed" description={`No more tips, reminders or offers from us. ${STILL}`}>
        {error}
        <AuthButton type="button" variant="secondary" disabled={busy} onClick={() => change(true)}>
          {busy ? 'One moment…' : 'I didn’t mean to, keep sending'}
        </AuthButton>
      </AuthShell>
    );
  }
  if (state === 'on') {
    return (
      <AuthShell title="You’re back on the list" description="We’ll keep sending you tips and news now and then.">
        <AuthButton href="/dashboard">Open my dashboard</AuthButton>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Stop our emails?" description={`You won’t get tips, reminders or offers from CostMyDish anymore. ${STILL}`}>
      {error}
      <AuthButton type="button" disabled={busy} onClick={() => change(false)}>
        {busy ? 'One moment…' : 'Unsubscribe'}
      </AuthButton>
    </AuthShell>
  );
}
