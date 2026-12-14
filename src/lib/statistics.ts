import type { ExpenseWithSplits } from '@/lib/api/expenses';
import { normalizeCurrencyCode, type CurrencyCode } from '@/lib/currency';

export type StatisticsPeriod = 'month' | 'year' | 'all';

function isInPeriod(createdAt: string, period: StatisticsPeriod, referenceDate: Date) {
  if (period === 'all') return true;
  const date = new Date(createdAt);
  return (
    date.getFullYear() === referenceDate.getFullYear() &&
    (period === 'year' || date.getMonth() === referenceDate.getMonth())
  );
}

export function computeStatistics(
  expenses: ExpenseWithSplits[],
  period: StatisticsPeriod,
  referenceDate = new Date(),
) {
  const groups = new Map<
    CurrencyCode,
    {
      currencyCode: CurrencyCode;
      totalAmount: number;
      byMember: Map<string, number>;
      byCategory: Map<string | null, number>;
      expenses: ExpenseWithSplits[];
    }
  >();

  for (const expense of expenses) {
    if (!isInPeriod(expense.created_at, period, referenceDate)) continue;
    const currencyCode = normalizeCurrencyCode(expense.currency_code);
    const group = groups.get(currencyCode) ?? {
      currencyCode,
      totalAmount: 0,
      byMember: new Map<string, number>(),
      byCategory: new Map<string | null, number>(),
      expenses: [],
    };
    group.totalAmount += expense.total_amount;
    group.expenses.push(expense);
    // "Paid" is per-payment now that an expense can have multiple payers —
    // each payer's own contribution counts toward their total, not the
    // expense's full amount.
    for (const payment of expense.expense_payments) {
      group.byMember.set(
        payment.member_id,
        (group.byMember.get(payment.member_id) ?? 0) + payment.amount_paid,
      );
    }
    group.byCategory.set(
      expense.category_id,
      (group.byCategory.get(expense.category_id) ?? 0) + expense.total_amount,
    );
    groups.set(currencyCode, group);
  }

  return [...groups.values()];
}
