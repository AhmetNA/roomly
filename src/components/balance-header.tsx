import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppSymbol } from '@/components/app-symbol';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import type { ExpenseWithSplits } from '@/lib/api/expenses';
import type { SettlementRow } from '@/lib/api/settlements';
import { computeMemberCurrencyBalances, computeSimplifiedTransfers } from '@/lib/debt';
import { computePersonalSpending } from '@/lib/personal-spending';
import { formatMoney } from '@/lib/currency';

export function BalanceHeader({
  expenses,
  settlements,
  memberId,
  onDebt,
  onPersonal,
}: {
  expenses: ExpenseWithSplits[];
  settlements: SettlementRow[];
  memberId?: string;
  onDebt: () => void;
  onPersonal: () => void;
}) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const balances = computeMemberCurrencyBalances(
    computeSimplifiedTransfers(expenses, settlements),
    memberId,
  );
  const { totals } = computePersonalSpending(expenses, memberId, 'thisMonth');
  return (
    <View style={{ borderBottomColor: theme.border, borderBottomWidth: StyleSheet.hairlineWidth }}>
      <Pressable
        accessibilityRole="button"
        onPress={onDebt}
        style={[styles.row, { paddingVertical: 12 }]}
      >
        <View style={{ flexShrink: 1, gap: 4 }}>
          {balances.length ? (
            balances.map((b) => (
              <View key={b.currencyCode}>
                <ThemedText type="small" themeColor="textSecondary">
                  {t(b.amount > 0 ? 'expenses.debtsYouAreOwed' : 'expenses.debtsYouOwe')}
                </ThemedText>
                <ThemedText style={styles.value} themeColor={b.amount > 0 ? 'success' : 'text'}>
                  {formatMoney(Math.abs(b.amount), b.currencyCode, i18n.language)}
                </ThemedText>
              </View>
            ))
          ) : (
            <ThemedText type="smallBold">
              {t(memberId ? 'ui.even' : 'expenses.debtSummaryTitle')}
            </ThemedText>
          )}
        </View>
        <View style={styles.link}>
          <ThemedText type="smallBold" themeColor="accent">
            {t('expenses.debtSummaryButton')}
          </ThemedText>
          <AppSymbol
            name={{ ios: 'chevron.right', android: 'chevron_right' }}
            size={16}
            tintColor={theme.accent}
          />
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onPersonal} style={styles.row}>
        <View style={styles.month}>
          {totals.length ? (
            (['totalShareCents', 'totalPaidCents'] as const).map((field) => (
              <View key={field} style={styles.column}>
                <ThemedText type="small" themeColor="textSecondary">
                  {t(field === 'totalShareCents' ? 'ui.monthShare' : 'ui.monthPaid')}
                </ThemedText>
                {totals.map((g) => (
                  <ThemedText type="smallBold" key={g.currencyCode}>
                    {formatMoney(g[field] / 100, g.currencyCode, i18n.language)}
                  </ThemedText>
                ))}
              </View>
            ))
          ) : (
            <ThemedText type="small">{t('ui.spending')}</ThemedText>
          )}
        </View>
        <AppSymbol
          name={{ ios: 'chevron.right', android: 'chevron_right' }}
          size={16}
          tintColor={theme.textSecondary}
        />
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 44,
    paddingVertical: 6,
  },
  month: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 8 },
  column: { flexGrow: 1, flexBasis: 132, maxWidth: '100%' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  value: {
    fontSize: 30,
    lineHeight: 38,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.7,
  },
});
