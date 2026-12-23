'use client';

import { useState } from 'react';
import { quietButton, SelectField } from '@/components/ToolKit';
import { COUNTRY_OPTIONS, outsideUS } from '@/lib/country';

/** "Where do you sell?": asked once in an account, then a small choice that can be changed. ask: ask first instead of starting as the US. */
export function SellingCountry({ country, onChoose, failed, ask = false }) {
  const [other, setOther] = useState(false);
  const problem = failed ? <p role="alert" className="mt-2 text-xs font-semibold text-red-600">Your country wasn’t saved, so we’ll ask again next time. It works for now.</p> : null;
  if (country || !ask) {
    return (
      <div className="max-w-60" data-testid="selling-country">
        <SelectField label="Where you sell" value={country || 'US'} onChange={onChoose} options={COUNTRY_OPTIONS} />
        {problem}
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-primary/30 bg-primary/5 p-4" data-testid="ask-country">
      <p className="font-bold text-text">Where do you sell?</p>
      <p className="mt-0.5 text-xs text-text-secondary">Labels follow the rules of a country. You can change this later.</p>
      {other ? (
        <SelectField className="mt-3 max-w-60" label="Your country" value="" onChange={onChoose} options={[['', 'Choose…'], ...COUNTRY_OPTIONS.filter(([code]) => code !== 'US').map(([code, name]) => [code, code === 'XX' ? 'My country isn’t here' : name])]} />
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={quietButton} onClick={() => onChoose('US')}>United States</button>
          <button type="button" className={quietButton} onClick={() => setOther(true)}>Another country</button>
        </div>
      )}
    </div>
  );
}

/** Over the print button for people who sell outside the US. */
export function RulesNotice({ country, nutrition = false }) {
  if (!outsideUS(country)) return null;
  return (
    <p className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900" data-testid="rules-notice">
      <strong>{nutrition ? 'This nutrition label follows US rules.' : 'This label follows US rules.'}</strong> Your country may need other allergens, wording or a different nutrition panel. Check your local rules before you sell.
    </p>
  );
}
