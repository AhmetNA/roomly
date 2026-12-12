import type { ExpenseWithSplits } from '@/lib/api/expenses';
import type { MemberRow } from '@/lib/api/household';

// Repeat only last month's entries not yet recorded this month. A draft
// carries the original participants, never a different replacement roster.
export function monthlyRepeats(
  expenses: ExpenseWithSplits[],
  members: MemberRow[],
  now = new Date(),
) {
  const active = new Set(members.filter((m) => !m.account_deleted_at).map((m) => m.id));
  const key = (e: ExpenseWithSplits) =>
    JSON.stringify([e.title.trim().toLocaleLowerCase('tr'), e.category_id, e.currency_code]);
  const month = (e: ExpenseWithSplits) => {
    const d = new Date(e.created_at);
    return (now.getFullYear() - d.getFullYear()) * 12 + now.getMonth() - d.getMonth();
  };
  const seen = new Set(expenses.filter((e) => month(e) === 0).map(key));
  return expenses.filter((e) => {
    if (
      month(e) !== 1 ||
      seen.has(key(e)) ||
      ![...e.expense_payments, ...e.expense_splits].every((row) => active.has(row.member_id))
    )
      return false;
    seen.add(key(e));
    return true;
  });
}
export function weeklyRotation(start: string, ids: string[], weeks: number) {
  if (!start || ids.length < 2) return [];
  const [year, month, day] = start.split('-').map(Number);
  return Array.from({ length: weeks }, (_, i) => ({
    dueDate: new Date(Date.UTC(year, month - 1, day + 7 * i)).toISOString().slice(0, 10),
    assigneeIds: [ids[i % ids.length]],
  }));
}
export function monthlyTrend(expenses: ExpenseWithSplits[], code: string, now = new Date()) {
  const months = Array.from({ length: 6 }, (_, i) => ({
    date: new Date(now.getFullYear(), now.getMonth() - 5 + i, 1),
    cents: 0,
  }));
  for (const e of expenses) {
    if ((e.currency_code || 'TRY') !== code) continue;
    const d = new Date(e.created_at);
    const index = 5 + (d.getFullYear() - now.getFullYear()) * 12 + d.getMonth() - now.getMonth();
    if (months[index]) months[index].cents += Math.round(e.total_amount * 100);
  }
  return months;
}
