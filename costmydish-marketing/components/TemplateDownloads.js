'use client';

import Link from 'next/link';
import { useState } from 'react';
import { SheetImport } from '@/components/SheetImport';
import { TemplateSignup } from '@/components/TemplateSignup';

const AFTER_DOWNLOAD_HREF = `/signup?from=template&next=${encodeURIComponent('/dashboard/calculate')}`;

/**
 * Download buttons for a guide's files. After a download, a short follow-up offers the online
 * version (signup_cta_clicked location=template-after-download, tracked by AnalyticsProvider).
 */
export function TemplateDownloads({ downloads }) {
  const [downloaded, setDownloaded] = useState(false);

  return (
    <div className="mt-8 rounded-2xl border border-primary/20 bg-primary/5 p-6">
      <div className="flex flex-wrap gap-3">
        {downloads.files.map((file) => (
          <a
            key={file.href}
            href={file.href}
            download
            onClick={() => setDownloaded(true)}
            className="rounded-full bg-primary px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-primary-dark"
          >
            {file.label}
          </a>
        ))}
      </div>
      {downloaded && downloads.signup ? (
        <div
          role="status"
          data-cta-location="template-after-download"
          data-testid="template-after-download"
          className="mt-4 flex flex-col gap-3 rounded-xl border border-primary/25 bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="text-sm font-bold text-primary-dark">Downloaded. Want it to calculate itself?</p>
            <p className="mt-1 text-xs leading-relaxed text-text-secondary">
              Fill it in, then come back and choose your file below: it opens in a free account, where one price change updates every dish.
            </p>
          </div>
          <Link
            href={AFTER_DOWNLOAD_HREF}
            className="shrink-0 rounded-full bg-primary px-5 py-2.5 text-center text-sm font-bold text-white shadow-md transition hover:bg-primary-dark"
          >
            Start free
          </Link>
        </div>
      ) : null}
      {downloads.note ? <p className="mt-4 text-sm leading-relaxed text-text-secondary">{downloads.note}</p> : null}
      {downloads.signup ? <SheetImport /> : null}
      {downloads.signup ? <TemplateSignup /> : null}
    </div>
  );
}
