'use client';

import { useSyncExternalStore } from 'react';
import { unitSystemFor } from '@/lib/unit-system';

const never = () => () => {};

/** True for a visitor who buys in pounds and measures in cups. Static HTML is written for the US, like its dollars. */
export function useUsUnits(currencyCode) {
  return useSyncExternalStore(never, () => unitSystemFor(currencyCode) === 'imperial', () => currencyCode === 'USD');
}
