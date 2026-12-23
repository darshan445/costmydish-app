'use client';

import { useState, useSyncExternalStore } from 'react';
import { track } from '@/lib/analytics';
import { countryOf, isCountry } from '@/lib/country';
import { getSupabase } from '@/lib/supabase';

const KEY = 'cmd-country';
const EVENT = 'cmd-country-change';

/** Keeps the country with the account, for every device. */
export async function saveCountry(country) {
  const { error } = await getSupabase().auth.updateUser({ data: { country } });
  if (error) throw new Error('Couldn’t save your country. Please try again.');
  track('country_chosen', { country });
}

function subscribe(onChange) {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}
function stored() {
  try {
    const value = window.localStorage.getItem(KEY);
    return isCountry(value) ? value : '';
  } catch {
    return '';
  }
}

/** Where the person sells: from their account, or from this browser on the public tools. '' until it is chosen. → { country, choose, failed } */
export function useCountry(user) {
  const visitor = useSyncExternalStore(subscribe, stored, () => '');
  const [picked, setPicked] = useState('');
  const [failed, setFailed] = useState(false);
  async function choose(country) {
    setPicked(country);
    setFailed(false);
    if (user) {
      await saveCountry(country).catch(() => setFailed(true));
      return;
    }
    try {
      window.localStorage.setItem(KEY, country);
    } catch {
      // Private mode: it holds for this page
    }
    window.dispatchEvent(new Event(EVENT));
  }
  return { country: picked || (user ? countryOf(user) : visitor), choose, failed };
}
