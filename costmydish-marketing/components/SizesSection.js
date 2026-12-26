'use client';

import dynamic from 'next/dynamic';

// Only downloaded when it is opened, so the public pages stay light
const SizesFields = dynamic(() => import('@/components/SizesFields').then((mod) => mod.SizesFields), { ssr: false });

/** "Boxes, dozens and other sizes (optional)" under a recipe's ingredients. The other props go to SizesFields. */
export function SizesSection({ open, onOpen, ...fields }) {
  const count = fields.extras.sizes?.length;
  return (
    <details open={open} onToggle={(event) => onOpen(event.currentTarget.open)} className="group mt-4 scroll-mt-24 rounded-xl border border-border bg-surface px-4" data-testid="sizes" id="sizes">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 text-sm font-bold text-text [&::-webkit-details-marker]:hidden">
        <span>Boxes, dozens and other sizes <span className="font-normal text-text-secondary">{count ? `(${count})` : '(optional)'}</span></span>
        <span className="text-primary transition group-open:rotate-45" aria-hidden="true">+</span>
      </summary>
      {open ? <SizesFields {...fields} /> : null}
    </details>
  );
}
