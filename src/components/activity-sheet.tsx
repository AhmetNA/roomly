import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';
import { TaskSheet } from '@/components/task-sheet';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { useTasksQuery } from '@/hooks/use-tasks';
import { useExpensesQuery } from '@/hooks/use-expenses';
import { useSettlementsQuery } from '@/hooks/use-settlements';
import { useShoppingItemsQuery } from '@/hooks/use-shopping-items';
import type { MemberRow } from '@/lib/api/household';
import { formatMoney, normalizeCurrencyCode } from '@/lib/currency';

// The current schema records participants, not the author of every edit.
// Only show actions which can be attributed to a member.
export function ActivitySheet({
  householdId,
  members,
  onClose,
}: {
  householdId: string;
  members: MemberRow[];
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const tasks = useTasksQuery(householdId);
  const expenses = useExpensesQuery(householdId);
  const payments = useSettlementsQuery(householdId);
  const shopping = useShoppingItemsQuery(householdId);
  const queries = [tasks, expenses, payments, shopping];
  const names = new Map(members.map((m) => [m.id, m.name]));
  const name = (id: string | null) => names.get(id ?? '') ?? '—';
  const rows: { id: string; date: string; label: string; detail: string }[] = [];
  for (const item of shopping.data ?? []) {
    rows.push({
      id: 'item' + item.id,
      date: item.created_at,
      label: item.name,
      detail: t('list.addedBy', { name: name(item.added_by) }),
    });
    if (item.is_purchased && item.purchased_at)
      rows.push({
        id: 'purchase' + item.id,
        date: item.purchased_at,
        label: item.name,
        detail: t('ui.bought', { name: name(item.purchased_by) }),
      });
  }
  for (const task of tasks.data ?? []) {
    rows.push({
      id: 'task' + task.id,
      date: task.created_at,
      label: task.title,
      detail: t('ui.assigned', { name: name(task.created_by) }),
    });
    if (task.completed_at)
      rows.push({
        id: 'done' + task.id,
        date: task.completed_at,
        label: task.title,
        detail: t('ui.completed', { name: name(task.completed_by) }),
      });
  }
  for (const x of expenses.data ?? []) {
    rows.push({
      id: 'expense' + x.id,
      date: x.created_at,
      label: x.title,
      detail:
        t('expenses.paidBySection') +
        ' · ' +
        x.expense_payments.map((p) => name(p.member_id)).join(', ') +
        ' · ' +
        formatMoney(x.total_amount, normalizeCurrencyCode(x.currency_code), i18n.language),
    });
  }
  for (const x of payments.data ?? []) {
    rows.push({
      id: 'payment' + x.id,
      date: x.created_at,
      label: t('expenses.paymentRowTitle', {
        from: name(x.from_member_id),
        to: name(x.to_member_id),
      }),
      detail:
        t('expenses.paymentRowLabel') +
        ' · ' +
        formatMoney(x.amount, normalizeCurrencyCode(x.currency_code), i18n.language),
    });
  }
  const formatter = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return (
    <TaskSheet title={t('ui.history')} onClose={onClose}>
      {queries.some((q) => q.isLoading) ? (
        <ActivityIndicator />
      ) : queries.some((q) => q.isError) ? (
        <PrimaryButton
          label={t('common.retry')}
          onPress={() => queries.forEach((q) => void q.refetch())}
        />
      ) : !rows.length ? (
        <ThemedText>{t('ui.noHistory')}</ThemedText>
      ) : (
        rows
          .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
          .slice(0, 100)
          .map((x) => (
            <View key={x.id}>
              <ThemedText type="small" themeColor="textSecondary">
                {formatter.format(new Date(x.date))}
              </ThemedText>
              <ThemedText>{x.label}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {x.detail}
              </ThemedText>
            </View>
          ))
      )}
    </TaskSheet>
  );
}
