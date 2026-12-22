import Link from 'next/link';

/** Under the one-ingredient converters: the same job for a full ingredient list. */
export function WholeRecipeLink({ to = 'grams' }) {
  return (
    <p className="mt-4 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-text">
      <Link href="/recipe-converter" className="font-bold text-primary underline">Convert a whole recipe</Link>
      {' '}Paste the ingredient list once and see every line in {to}.
    </p>
  );
}
