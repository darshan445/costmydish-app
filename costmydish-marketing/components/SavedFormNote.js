/** Says where the form is kept, with a way to remove it (it can hold a customer's name and address). */
export function SavedFormNote({ kept, onClear }) {
  return (
    <div className="mt-3 text-xs leading-relaxed text-text-secondary">
      <p>{kept ? 'Kept in this browser for 90 days after your last change, so you can come back to it. It is not sent to us.' : 'What you type is kept in this browser only.'} Save the PDF for your records.</p>
      {kept ? <button type="button" onClick={onClear} className="min-h-11 font-semibold text-primary underline">Clear this form</button> : null}
    </div>
  );
}
