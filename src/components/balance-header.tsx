import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppSymbol } from '@/components/app-symbol';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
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
      <Pressable
        accessibilityRole="button"
        onPress={onPersonal}
        style={({ pressed }) => [
          styles.monthCard,
          { backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement },
        ]}
      >
        <View style={[styles.monthIcon, { backgroundColor: `${theme.accent}17` }]}>
          <AppSymbol
            name={{ ios: 'wallet.bifold', android: 'account_balance_wallet' }}
            size={20}
            tintColor={theme.accent}
          />
        </View>
        <View style={styles.monthContent}>
          <View style={styles.column}>
            <ThemedText type="smallBold">{t('ui.monthPaid')}</ThemedText>
            {totals.length ? (
              totals.map((total) => (
                <ThemedText key={total.currencyCode} themeColor="accent" style={styles.monthAmount}>
                  {formatMoney(total.totalPaidCents / 100, total.currencyCode, i18n.language)}
                </ThemedText>
              ))
            ) : (
              <ThemedText type="small" themeColor="textSecondary">
                {t('personalSpending.empty')}
              </ThemedText>
            )}
          </View>
          {totals.length > 0 && (
            <View style={styles.column}>
              <ThemedText type="small" themeColor="textSecondary">
                {t('ui.monthShare')}
              </ThemedText>
              {totals.map((total) => (
                <ThemedText key={total.currencyCode} type="smallBold" style={styles.monthShare}>
                  {formatMoney(total.totalShareCents / 100, total.currencyCode, i18n.language)}
                </ThemedText>
              ))}
            </View>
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
  monthCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.three,
    padding: 12,
    minHeight: 48,
    borderRadius: Spacing.three,
  },
  monthIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthContent: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.two,
    rowGap: Spacing.one,
  },
  column: { flexGrow: 1, flexShrink: 1, flexBasis: 104, minWidth: 0 },
  monthAmount: { fontSize: 19, lineHeight: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  monthShare: { lineHeight: 24, fontVariant: ['tabular-nums'] },
  link: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  value: {
    fontSize: 30,
    lineHeight: 38,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.7,
  },
});
