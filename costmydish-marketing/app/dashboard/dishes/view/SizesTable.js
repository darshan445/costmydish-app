import Link from 'next/link';
import { formatMoney } from '@/lib/food-cost';
import { costOfOne, countsWork } from '@/lib/full-cost';
import { formatTitle, packagingNames } from '@/lib/sizes';
import { StatusPill, secondaryButtonClass } from '../../ui';

const quantityText = (value) => String(Number(value.toFixed(2)));

/** Every size this recipe is sold in: what one costs, its price and what it leaves. The sizes themselves are changed on the edit screen. */
export function SizesTable({ dish, symbol, word }) {
  const { formats, main } = dish.cost;
  const money = (amount) => formatMoney(amount, symbol);
  const edit = `/dashboard/dishes/edit?id=${dish.id}&open=sizes`;
  if (formats.length < 2) {
    return (
      <section className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-dashed border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between" data-testid="add-size">
        <div>
          <h2 className="font-bold text-text">{main.unitName === 'whole' ? 'Do you sell it by the slice too?' : 'Do you sell it in boxes too?'}</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">Add a box of 6, a dozen or any other size. Each one gets its own box and price, from this one recipe.</p>
        </div>
        <Link href={edit} className={`${secondaryButtonClass} shrink-0`}>Add a size</Link>
      </section>
    );
  }
  const counted = countsWork(dish.extras);
  const cell = 'px-3 py-3 text-right sm:px-4';
  const amountCell = `${cell} whitespace-nowrap`; // keeps the minus of a loss next to its number
  return (
    <section className="mt-8" data-testid="sizes-table">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 className="text-lg font-bold text-text">Sizes you sell</h2>
        <Link href={edit} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline">Change sizes</Link>
      </div>
      <div className="mt-1 overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-text-secondary">
            <tr>
              <th className="px-3 py-3 font-semibold sm:px-4">Size</th>
              <th className={`${cell} font-semibold`}>Costs you</th>
              <th className={`${cell} font-semibold`}>Price</th>
              <th className={`${cell} font-semibold`}>Profit</th>
              <th className={`hidden ${cell} font-semibold sm:table-cell`}>Status</th>
            </tr>
          </thead>
          <tbody>
            {formats.map((format) => {
              const names = format.size ? packagingNames(format.size) : [];
              const price = format.price ?? format.suggestedPrice;
              const profit = price == null ? null : price - costOfOne(format);
              return (
                <tr key={format.id} className="border-b border-border/70 align-top last:border-0">
                  <td className="px-3 py-3 font-medium text-text sm:px-4">
                    {format.isDefault ? `One ${word}` : formatTitle(format, main)}
                    <span className="block text-xs font-normal text-text-secondary">{quantityText(format.quantity)} from one batch{names.length ? ` · ${names.join(', ')}` : ''}</span>
                  </td>
                  <td className={amountCell}>{money(costOfOne(format))}</td>
                  <td className={`${amountCell} font-semibold`}>{money(price)}{format.price == null && price != null ? <span className="block text-xs font-normal text-text-secondary">suggested</span> : null}</td>
                  <td className={`${amountCell} font-semibold ${profit < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{money(profit)}</td>
                  <td className={`hidden ${cell} sm:table-cell`}><StatusPill status={format.status} counted={counted} missing={names.length ? 'Labor not added' : undefined} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
