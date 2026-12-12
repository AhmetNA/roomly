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
import { formatMoney, type CurrencyCode } from '@/lib/currency';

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
  const { data: expenses = [] } = useExpensesQuery(householdId);
  const [period, setPeriod] = useState<StatisticsPeriod>('month');

  const stats = useMemo(() => computeStatistics(expenses, period), [expenses, period]);
  const nameById = useMemo(() => new Map(members.map((m) => [m.id, m.name])), [members]);
  const categoryNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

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
              {(['month', 'year', 'all'] as const).map((p) => (
                <Pressable
                  key={p}
                  onPress={() => setPeriod(p)}
                  style={[
                    styles.segment,
                    { backgroundColor: period === p ? theme.accent : theme.backgroundElement },
                  ]}
                >
                  <ThemedText type="small" themeColor={period === p ? 'onAccent' : undefined}>
                    {t(
                      `statistics.period${p === 'month' ? 'Month' : p === 'year' ? 'Year' : 'All'}`,
                    )}
                  </ThemedText>
                </Pressable>
              ))}
            </View>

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
                  {period === 'month' && (
                    <Trend
                      months={monthlyTrend(expenses, group.currencyCode)}
                      currency={group.currencyCode}
                    />
                  )}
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
                        label={
                          categoryId
                            ? (categoryNameById.get(categoryId) ?? '—')
                            : t('statistics.uncategorized')
                        }
                        amount={amount}
                        total={group.totalAmount}
                        currencyCode={group.currencyCode}
                        locale={i18n.language}
                      />
                    ))}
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
}: {
  months: ReturnType<typeof monthlyTrend>;
  currency: CurrencyCode;
}) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const [selected, select] = useState(5);
  const max = Math.max(1, ...months.map((m) => m.cents));
  const label = (i: number) =>
    new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric' }).format(
      months[i].date,
    ) +
    ' · ' +
    formatMoney(months[i].cents / 100, currency, i18n.language);
  return (
    <View style={{ gap: 6, marginTop: 12 }}>
      <ThemedText type="smallBold">{t('ui.trend')}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
        {label(selected)}
      </ThemedText>
      <View style={{ flexDirection: 'row' }}>
        {months.map((m, i) => (
          <Pressable
            key={i}
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: 4,
              minHeight: 92,
            }}
            accessibilityState={{ selected: i === selected }}
            accessibilityRole="button"
            accessibilityLabel={label(i)}
            onPress={() => select(i)}
          >
            <View
              style={{
                width: '56%',
                height: Math.max(2, (64 * m.cents) / max),
                borderRadius: 3,
                backgroundColor: m.cents ? theme.accent : theme.border,
                opacity: selected === i ? 1 : 0.4,
              }}
            />
            <ThemedText type="small" themeColor={i === selected ? 'accent' : 'textSecondary'}>
              {new Intl.DateTimeFormat(i18n.language, { month: 'short' }).format(m.date)}
            </ThemedText>
          </Pressable>
        ))}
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
