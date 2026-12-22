'use client';

import { useState } from 'react';
import { DownloadLinks, Field, Row, ToolGrid, ToolShell, useToolTracking } from '@/components/ToolKit';
import { parLevel } from '@/lib/par-level';
import { numberError, readNumber } from '@/lib/tool-number';

const FILES = [
  { href: '/templates/restaurant-inventory-template.xlsx', label: 'Download the restaurant template (Excel)' },
  { href: '/templates/bakery-inventory-template.xlsx', label: 'Download the bakery template (Excel)' },
];

export function ParLevelTool() {
  const { markUsed } = useToolTracking('par-level', 'Par level calculator');
  const [weekly, setWeekly] = useState('64');
  const [safety, setSafety] = useState('25');
  const [deliveries, setDeliveries] = useState('2');
  const [onHand, setOnHand] = useState('14');
  const positive = { allowZero: false };
  const optional = { optional: true };
  const result = parLevel({
    weeklyUse: readNumber(weekly, positive),
    safetyPercent: readNumber(safety, optional) ?? 0,
    deliveries: readNumber(deliveries, positive),
    onHand: readNumber(onHand, optional) ?? 0,
  });

  return (
    <div className="space-y-6">
      <DownloadLinks files={FILES} note="Free, no sign-up. Works in Excel, Google Sheets and LibreOffice. Count sheet, order sheet, par levels, waste log and prep list in one file." />
      <ToolShell title="Par level calculator" onUse={markUsed}>
        <ToolGrid
          result={(
            <>
              <Row label="Par level" value={result ? result.par : '—'} strong />
              <Row label="Order now" value={result ? result.order : '—'} strong tone="good" />
              <p className="mt-3 text-xs leading-relaxed text-text-secondary">Rounded up to a whole unit. Use the unit you order in: pounds, cases or bottles.</p>
            </>
          )}
        >
          <div className="grid gap-4 @md/calc:grid-cols-2">
            <Field label="Used per week" value={weekly} onChange={setWeekly} error={numberError(weekly, positive)} hint="Average of the last few weeks" />
            <Field label="Safety stock" suffix="%" value={safety} onChange={setSafety} error={numberError(safety, optional)} hint="Extra for a busy week or a late truck" />
            <Field label="Deliveries per week" value={deliveries} onChange={setDeliveries} error={numberError(deliveries, positive)} />
            <Field label="On hand now" value={onHand} onChange={setOnHand} error={numberError(onHand, optional)} />
          </div>
        </ToolGrid>
      </ToolShell>
    </div>
  );
}
