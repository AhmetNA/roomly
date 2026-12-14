import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SheetHeader } from '@/components/sheet-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { monthlyTrend } from '@/lib/home-tools';
import { Spacing } from '@/constants/theme';
import { useExpensesQuery } from '@/hooks/use-expenses';
import { useTheme } from '@/hooks/use-theme';
import type { CategoryRow } from '@/lib/api/categories';
import type { MemberRow } from '@/lib/api/household';
import { computeStatistics, type StatisticsPeriod } from '@/lib/statistics';
import { CURRENCY_CODES, formatMoney, type CurrencyCode } from '@/lib/currency';

export function StatisticsModal({
  visible,
  householdId,
  members,
  categories,
  onClose,
}: {
  visible: boolean;
  householdId: string | undefined;
  members: MemberRow[];
  categories: CategoryRow[];
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { data: expenses } = useExpensesQuery(householdId);
  const [period, setPeriod] = useState<StatisticsPeriod>('month');
  const [selectedMonth, setSelectedMonth] = useState<number>();
  const today = new Date();
  const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
  const activeMonth = selectedMonth ?? currentMonth;
  const referenceDate = period === 'month' ? activeMonth : currentMonth;

  const stats = useMemo(
    () => computeStatistics(expenses ?? [], period, new Date(referenceDate)),
    [expenses, period, referenceDate],
  );
  const trends = useMemo(
    () =>
      CURRENCY_CODES.map((currency) => ({
        currency,
        months: monthlyTrend(expenses ?? [], currency, new Date(currentMonth)),
      })).filter(({ months }) => months.some(({ cents }) => cents > 0)),
    [expenses, currentMonth],
  );
  const nameById = useMemo(() => new Map(members.map((m) => [m.id, m.name])), [members]);
  const categoryNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );
  const categoryLabel = (id: string | null) =>
    categoryNameById.get(id ?? '') ?? t('statistics.uncategorized');

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.container}>
          <SheetHeader title={t('statistics.title')} onClose={onClose} />
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.segmentRow}>
              {(['month', 'year', 'all'] as const).map((p) => {
                const selected = period === p && (p !== 'month' || activeMonth === currentMonth);
                return (
                  <Pressable
                    key={p}
                    onPress={() => {
                      setPeriod(p);
                      if (p === 'month') setSelectedMonth(undefined);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[
                      styles.segment,
                      { backgroundColor: selected ? theme.accent : theme.backgroundElement },
                    ]}
                  >
                    <ThemedText type="small" themeColor={selected ? 'onAccent' : undefined}>
                      {t(
                        `statistics.period${p === 'month' ? 'Month' : p === 'year' ? 'Year' : 'All'}`,
                      )}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            {period === 'month' && trends.length > 0 && (
              <View style={styles.trends}>
                <ThemedText type="smallBold">{t('ui.trend')}</ThemedText>
                {trends.map(({ currency, months }) => (
                  <Trend
                    key={currency}
                    months={months}
                    currency={currency}
                    selectedMonth={activeMonth}
                    onSelectMonth={setSelectedMonth}
                  />
                ))}
              </View>
            )}

            {stats.length === 0 ? (
              <ThemedText type="default" themeColor="textSecondary" style={styles.empty}>
                {t('statistics.empty')}
              </ThemedText>
            ) : (
              stats.map((group) => (
                <View key={group.currencyCode} style={styles.currencyGroup}>
                  <ThemedView style={[styles.totalCard, { backgroundColor: `${theme.accent}17` }]}>
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('statistics.totalLabel')}
                    </ThemedText>
                    <ThemedText type="title" themeColor="accent" style={styles.totalAmount}>
                      {formatMoney(group.totalAmount, group.currencyCode, i18n.language)}
                    </ThemedText>
                  </ThemedView>
                  <ThemedText
                    type="smallBold"
                    themeColor="textSecondary"
                    style={styles.sectionTitle}
                  >
                    {t('statistics.byMemberTitle')}
                  </ThemedText>
                  {[...group.byMember.entries()]
                    .sort((a, b) => b[1] - a[1])
                    .map(([memberId, amount]) => (
                      <StatRow
                        key={memberId}
                        label={nameById.get(memberId) ?? '—'}
                        amount={amount}
                        total={group.totalAmount}
                        currencyCode={group.currencyCode}
                        locale={i18n.language}
                      />
                    ))}

                  <ThemedText
                    type="smallBold"
                    themeColor="textSecondary"
                    style={styles.sectionTitle}
                  >
                    {t('statistics.byCategoryTitle')}
                  </ThemedText>
                  {[...group.byCategory.entries()]
                    .sort((a, b) => b[1] - a[1])
                    .map(([categoryId, amount]) => (
                      <StatRow
                        key={categoryId ?? 'none'}
                        label={categoryLabel(categoryId)}
                        amount={amount}
                        total={group.totalAmount}
                        currencyCode={group.currencyCode}
                        locale={i18n.language}
                      />
                    ))}

                  {period === 'month' && (
                    <View style={styles.expenseList}>
                      <ThemedText type="smallBold" themeColor="textSecondary">
                        {t('personalSpending.expenses')}
                      </ThemedText>
                      {group.expenses.map((expense) => (
                        <View
                          key={expense.id}
                          style={[styles.expenseRow, { borderColor: theme.border }]}
                        >
                          <View style={styles.row}>
                            <ThemedText style={styles.expenseTitle}>{expense.title}</ThemedText>
                            <ThemedText type="smallBold">
                              {formatMoney(expense.total_amount, group.currencyCode, i18n.language)}
                            </ThemedText>
                          </View>
                          <ThemedText type="small" themeColor="textSecondary">
                            {categoryLabel(expense.category_id)}
                          </ThemedText>
                          {expense.expense_payments.map((payment) => (
                            <ThemedText key={payment.id} type="small" themeColor="textSecondary">
                              {t('statistics.expensePayer', {
                                name: nameById.get(payment.member_id) ?? '—',
                                amount: formatMoney(
                                  payment.amount_paid,
                                  group.currencyCode,
                                  i18n.language,
                                ),
                              })}
                            </ThemedText>
                          ))}
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              ))
            )}
          </ScrollView>
        </SafeAreaView>
      </ThemedView>
    </Modal>
  );
}

function StatRow({
  label,
  amount,
  total,
  currencyCode,
  locale,
}: {
  label: string;
  amount: number;
  total: number;
  currencyCode: CurrencyCode;
  locale: string;
}) {
  const theme = useTheme();
  const ratio = Math.min(1, amount / (total || 1));
  return (
    <View style={{ paddingVertical: 6, gap: 7 }}>
      <View style={styles.row}>
        <ThemedText style={{ flexShrink: 1 }}>
          {label}{' '}
          <ThemedText type="small" themeColor="textSecondary">
            {Intl.NumberFormat(locale, { style: 'percent' }).format(ratio)}
          </ThemedText>
        </ThemedText>
        <ThemedText type="smallBold">{formatMoney(amount, currencyCode, locale)}</ThemedText>
      </View>
      <View
        style={{
          height: 5,
          backgroundColor: theme.backgroundElement,
          borderRadius: 4,
          flexDirection: 'row',
        }}
      >
        <View style={{ height: 5, flex: ratio, backgroundColor: theme.accent, borderRadius: 4 }} />
        <View style={{ flex: 1 - ratio }} />
      </View>
    </View>
  );
}
function Trend({
  months,
  currency,
  selectedMonth,
  onSelectMonth,
}: {
  months: ReturnType<typeof monthlyTrend>;
  currency: CurrencyCode;
  selectedMonth: number;
  onSelectMonth: (month: number) => void;
}) {
  const { i18n } = useTranslation();
  const theme = useTheme();
  const max = Math.max(1, ...months.map((m) => m.cents));
  const monthAndYear = new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric' });
  const monthShort = new Intl.DateTimeFormat(i18n.language, { month: 'short' });
  const label = ({ date, cents }: (typeof months)[number]) =>
    `${monthAndYear.format(date)} · ${formatMoney(cents / 100, currency, i18n.language)}`;
  const selected = months.find((m) => m.date.getTime() === selectedMonth);
  return (
    <View style={styles.trend}>
      <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
        {selected && label(selected)}
      </ThemedText>
      <View style={{ flexDirection: 'row' }}>
        {months.map((m) => {
          const monthTime = m.date.getTime();
          const isSelected = monthTime === selectedMonth;
          return (
            <Pressable
              key={monthTime}
              style={styles.monthButton}
              accessibilityState={{ selected: isSelected }}
              accessibilityRole="button"
              accessibilityLabel={label(m)}
              onPress={() => onSelectMonth(monthTime)}
            >
              <View
                style={{
                  width: '56%',
                  height: Math.max(2, (64 * m.cents) / max),
                  borderRadius: 3,
                  backgroundColor: isSelected || m.cents > 0 ? theme.accent : theme.border,
                  opacity: isSelected ? 1 : 0.4,
                }}
              />
              <ThemedText
                type={isSelected ? 'smallBold' : 'small'}
                themeColor={isSelected ? 'accent' : 'textSecondary'}
              >
                {monthShort.format(m.date)}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
    gap: Spacing.two,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.two,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: Spacing.two,
  },
  trends: { gap: Spacing.two, marginTop: Spacing.two },
  trend: { gap: Spacing.one },
  monthButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.one,
    minHeight: 92,
  },
  totalCard: {
    padding: Spacing.four,
    borderRadius: Spacing.three,
    alignItems: 'center',
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
  currencyGroup: { gap: Spacing.two },
  totalAmount: {
    fontSize: 36,
    lineHeight: 42,
  },
  sectionTitle: {
    marginTop: Spacing.three,
  },
  expenseList: { marginTop: Spacing.three, gap: Spacing.one },
  expenseRow: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.two,
    gap: Spacing.half,
  },
  expenseTitle: { flexShrink: 1, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
    alignItems: 'baseline',
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.five,
  },
});
