import { quietButton } from '@/components/ToolKit';

/** On an invoice, until "Paid so far" is filled in: the deposit of the order or quote is easily asked for twice. deposit, total: ready to read. */
export function DepositQuestion({ deposit, total, onYes, onNo }) {
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="deposit-question">
      <p className="font-bold">Did they pay the {deposit} deposit?</p>
      <p className="mt-1">Until you answer, this invoice asks for the full {total}.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={quietButton} onClick={onYes}>Yes, take it off</button>
        <button type="button" className={quietButton} onClick={onNo}>No, not paid</button>
      </div>
    </div>
  );
}
