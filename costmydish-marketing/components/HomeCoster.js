'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { TextArea, primaryButton, quietButton, useToolTracking } from '@/components/ToolKit';

// Reading recipes and the price form only download once someone uses the box, so the homepage opens as fast as before
const loadResult = () => import('@/components/HomeCosterResult').then((mod) => mod.HomeCosterResult);
const HomeCosterResult = dynamic(loadResult, {
  ssr: false,
  loading: () => <p role="status" className="py-10 text-center text-sm text-text-secondary">Reading your recipe…</p>,
});

/** The recipe box at the top of the homepage: paste, type what you paid, see the cost. No account needed. */
export function HomeCoster() {
  const [text, setText] = useState('');
  const [work, setWork] = useState(null);
  const { markUsed, event } = useToolTracking('home-recipe', 'Homepage recipe box');

  function open(next) {
    markUsed();
    setWork(next);
  }

  return (
    <div id="calculator" className="@container/calc scroll-mt-20 rounded-3xl border border-border bg-surface p-4 shadow-lg sm:p-6">
      {work ? (
        <HomeCosterResult key={work.id} text={work.text} event={event} onRestart={() => setWork(null)} />
      ) : (
        <form onSubmit={(submit) => { submit.preventDefault(); if (text.trim()) open({ id: 'pasted', text }); }}>
          <h2 className="text-xl font-extrabold text-text">What does your recipe cost?</h2>
          <TextArea
            className="mt-3"
            label="Paste a recipe, one ingredient per line"
            rows={7}
            value={text}
            maxLength={20000}
            onChange={setText}
            placeholder={'Banana bread\nMakes 10 slices\n2 cups flour\n1/2 cup butter\n3 bananas\n2 eggs'}
            hint="Copied from a website, a note or a spreadsheet. We never guess a price: you type what you paid."
          />
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="submit" onFocus={loadResult} onPointerEnter={loadResult} className={primaryButton} disabled={!text.trim()}>See the cost</button>
            <button type="button" onFocus={loadResult} onPointerEnter={loadResult} className={quietButton} onClick={() => open({ id: 'example', text: null })}>Show me an example</button>
          </div>
        </form>
      )}
    </div>
  );
}
