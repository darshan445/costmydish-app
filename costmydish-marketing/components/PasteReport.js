import { MAX_PASTE_LINES, UNREAD_REASONS } from '@/lib/recipe-paste';

/** Why a pasted line was not added, for the public tools (the dashboard editor lets people skip a line instead). */
function unreadText(reason) {
  if (reason === 'yield') return 'type how many it makes in “Yield”.';
  if (reason === 'name') return 'not added. If it is the dish name, type it below.';
  return UNREAD_REASONS[reason]?.replace(/,? or skip it\.$/, ', or leave it out.') ?? 'Check this line.';
}

export function PasteReport({ unread, tooLong }) {
  return (
    <>
      {tooLong ? <p className="mt-1 text-xs text-amber-800">Only the first {MAX_PASTE_LINES} ingredients were added.</p> : null}
      {unread.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-amber-900" data-testid="paste-unread">
          {unread.map((line, index) => <li key={index} className="[overflow-wrap:anywhere]"><strong>{line.text}</strong>: {unreadText(line.reason)}</li>)}
        </ul>
      ) : null}
    </>
  );
}
