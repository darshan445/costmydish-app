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

/** The recipe box at the top of the homepage: the same start as a new dish in the dashboard, without AI. No account needed. */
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
          <h2 className="text-xl font-extrabold text-text">What are you making?</h2>
          <TextArea
            className="mt-2"
            label="Type a dish name, or a whole recipe"
            rows={6}
            value={text}
            maxLength={20000}
            onChange={setText}
            placeholder={'Banana bread\n\nor paste a recipe:\n2 cups flour\n3 bananas'}
            hint="You can paste from a website, a note or a spreadsheet. Next, you type what you paid. No account needed."
          />
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="submit" onFocus={loadResult} onPointerEnter={loadResult} className={primaryButton} disabled={!text.trim()}>Fill in my recipe</button>
            <button type="button" onFocus={loadResult} onPointerEnter={loadResult} className={quietButton} onClick={() => open({ id: 'example', text: null })}>Try an example</button>
          </div>
        </form>
      )}
    </div>
  );
}
