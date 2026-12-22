'use client';

import Link from 'next/link';
import { batchStock } from '@/lib/stock';
import { StockChange } from '../../stock/StockChange';

const TEXT = {
  title: 'Made this batch?',
  intro: 'Take what you used off your stock count. You see the new amounts first.',
  nothing: <>Once you count these ingredients on the <Link href="/dashboard/stock" className="font-semibold text-primary underline">Stock page</Link>, you can take each batch off the count here.</>,
  open: 'I made it: update my stock',
  again: 'I made it again',
  column: 'Used',
  done: 'Taken off your stock',
  unfit: 'Left alone, because the recipe’s unit doesn’t fit the pack',
};

/** After cooking: takes the batch off the stock count. plan: [{ dish, factor }]. planKey changes with the batch. */
export function BatchStock({ plan, planKey, ...props }) {
  return <StockChange {...props} compute={(stock) => batchStock(plan, stock)} changeKey={planKey} text={TEXT} events={['stock_batch_taken', 'stock_batch_undone']} testId="batch-stock" />;
}
