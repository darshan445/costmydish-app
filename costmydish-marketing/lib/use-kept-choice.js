'use client';

import { useEffect, useState } from 'react';

/** A choice like the order of a list, kept in this browser. values: what it can be, the first one to start with. Returns [value, setValue]. */
export function useKeptChoice(key, values) {
  const [value, setValue] = useState(values[0]);
  useEffect(() => {
    try {
      const kept = window.localStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage can only be read after the first render
      if (values.includes(kept)) setValue(kept);
    } catch {
      // No storage: it starts with the first one every time
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read once
  }, []);
  return [value, (next) => {
    setValue(next);
    try {
      window.localStorage.setItem(key, next);
    } catch {
      // Only a convenience
    }
  }];
}
