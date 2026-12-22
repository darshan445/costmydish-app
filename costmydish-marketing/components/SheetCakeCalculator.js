'use client';

import { useState } from 'react';
import { Choice, Field, Row, SelectField, ToolGrid, ToolShell, useExamplePrice, useToolTracking } from '@/components/ToolKit';
import { PIECES, SHEET_SIZES, sheetCuts } from '@/lib/cake-servings';
import { getCurrency } from '@/lib/currency';
import { formatMoney } from '@/lib/food-cost';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';

const positive = { allowZero: false };
const optional = { optional: true };

/** Top view of the cake with its cuts. */
function CutPlan({ length, width, cuts }) {
  const lines = (count, total) => Array.from({ length: count - 1 }, (_, index) => ((index + 1) * total) / count);
  return (
    <svg viewBox={`-0.3 -0.3 ${length + 0.6} ${width + 0.6}`} className="mt-4 w-full" role="img" aria-label={`Cut ${cuts.across} pieces by ${cuts.down} pieces`}>
      <rect x="0" y="0" width={length} height={width} rx="0.4" className="fill-primary/10 stroke-primary" strokeWidth="0.15" />
      {lines(cuts.across, length).map((x) => <line key={`x${x}`} x1={x} x2={x} y1="0" y2={width} className="stroke-primary" strokeWidth="0.1" strokeDasharray="0.4 0.25" />)}
      {lines(cuts.down, width).map((y) => <line key={`y${y}`} x1="0" x2={length} y1={y} y2={y} className="stroke-primary" strokeWidth="0.1" strokeDasharray="0.4 0.25" />)}
    </svg>
  );
}

export function SheetCakeCalculator() {
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const { markUsed } = useToolTracking('sheet-cake', 'Sheet cake size calculator');
  const [sizeId, setSizeId] = useState('half');
  const [length, setLength] = useState('18');
  const [width, setWidth] = useState('12');
  const [pieceId, setPieceId] = useState('2x3');
  const [guests, setGuests] = useState('60');
  const [cost, setCost] = useExamplePrice('32', code);

  const long = readNumber(length, positive);
  const short = readNumber(width, positive);
  const piece = PIECES.find((item) => item.id === pieceId);
  const cuts = sheetCuts(long, short, piece.a, piece.b);
  const guestCount = readNumber(guests, positive);
  const cakes = cuts?.pieces > 0 && guestCount ? Math.ceil(guestCount / cuts.pieces) : null;
  const costValue = readNumber(cost, optional);

  function pickSize(id) {
    setSizeId(id);
    const size = SHEET_SIZES.find((item) => item.id === id);
    if (!size) return;
    setLength(String(size.length));
    setWidth(String(size.width));
  }

  return (
    <ToolShell title="How many pieces does it cut into?" currency onUse={markUsed}>
      <ToolGrid
        result={(
          <>
            <Row label="Pieces from one cake" value={cuts?.pieces || '—'} strong tone="good" />
            {cuts?.pieces ? <Row label="Cut" value={`${cuts.across} × ${cuts.down}`} /> : null}
            <Row label={`Cakes for ${guestCount ?? '—'} guests`} value={cakes ?? '—'} strong />
            <Row label="Cost per piece" value={cuts?.pieces && costValue != null ? formatMoney(costValue / cuts.pieces, symbol) : '—'} />
            {cuts?.pieces && cuts.pieces <= 400 ? <CutPlan length={long} width={short} cuts={cuts} /> : null}
            <p className="mt-3 text-xs leading-relaxed text-text-secondary">Whole pieces from straight cuts, so the count can be a little lower than area ÷ piece.</p>
          </>
        )}
      >
        <div className="space-y-5">
          <SelectField label="Sheet cake size" value={sizeId} onChange={pickSize} options={[...SHEET_SIZES.map((size) => [size.id, size.label]), ['own', 'My own size']]} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Length" suffix="in" value={length} onChange={(value) => { setLength(value); setSizeId('own'); }} error={numberError(length, positive)} />
            <Field label="Width" suffix="in" value={width} onChange={(value) => { setWidth(value); setSizeId('own'); }} error={numberError(width, positive)} />
          </div>
          <Choice legend="Piece" name="sheet-piece" value={pieceId} onChange={setPieceId} options={PIECES.map((item) => [item.id, item.label])} />
          <div className="grid gap-3 @md/calc:grid-cols-2">
            <Field label="Guests" type="numeric" value={guests} onChange={setGuests} error={numberError(guests, positive)} />
            <Field label="What one cake costs you" prefix={symbol} value={cost} onChange={setCost} error={numberError(cost, optional)} />
          </div>
        </div>
      </ToolGrid>
    </ToolShell>
  );
}
