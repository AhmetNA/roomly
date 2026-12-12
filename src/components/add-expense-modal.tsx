import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppSymbol } from '@/components/app-symbol';
import { ExpenseAttachments } from '@/components/expense-attachments';
import type { ReceiptPhoto } from '@/lib/api/receipts';
import { CategoryPicker } from '@/components/category-picker';
import { PrimaryButton } from '@/components/primary-button';
import { SheetHeader } from '@/components/sheet-header';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { CardShadow, Spacing } from '@/constants/theme';
import {
  formatMoney,
  CURRENCY_CODES,
  CURRENCY_SYMBOLS,
  normalizeCurrencyCode,
  type CurrencyCode,
} from '@/lib/currency';
import { useCategoriesQuery } from '@/hooks/use-categories';
import { useCreateExpenseMutation, useUpdateExpenseMutation } from '@/hooks/use-expenses';
import { useTheme } from '@/hooks/use-theme';
import { showAlert } from '@/lib/alert';
import { getExpenseErrorMessageKey, type ExpenseWithSplits } from '@/lib/api/expenses';
import type { MemberRow } from '@/lib/api/household';
import { computeEqualSplit, computeSharesSplit, sumSplitAmounts } from '@/lib/expense-split';

type SplitType = 'equal' | 'shares' | 'fixed';

export function AddExpenseModal({
  visible,
  householdId,
  members: allMembers,
  currentMemberId,
  editingExpense,
  previous = [],
  shopping,
  onClose,
}: {
  visible: boolean;
  householdId: string | undefined;
  members: MemberRow[];
  currentMemberId: string | undefined;
  editingExpense: ExpenseWithSplits | null;
  previous?: ExpenseWithSplits[];
  shopping?: { names: string[]; categoryId: string | null };
  onClose: () => void;
}) {
  const members = useMemo(
    () => (editingExpense ? allMembers : allMembers.filter((member) => !member.account_deleted_at)),
    [allMembers, editingExpense],
  );
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { data: categories = [] } = useCategoriesQuery(householdId);
  const createExpense = useCreateExpenseMutation(householdId);
  const updateExpense = useUpdateExpenseMutation(householdId);
  const editing = editingExpense !== null;
  const pending = createExpense.isPending || updateExpense.isPending;

  const [title, setTitle] = useState('');
  const [itemsText, setItemsText] = useState('');
  const [receipt, setReceipt] = useState<ReceiptPhoto | null>(null);
  const [amountText, setAmountText] = useState('');
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>('TRY');
  const [currencyMenuOpen, setCurrencyMenuOpen] = useState(false);
  const [payerIds, setPayerIds] = useState<string[]>(currentMemberId ? [currentMemberId] : []);
  const [paidText, setPaidText] = useState<Record<string, string>>({});
  const [categoryId, setCategoryId] = useState<string | null | undefined>(undefined);
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [participantIds, setParticipantIds] = useState<string[]>(members.map((m) => m.id));
  const [sharesText, setSharesText] = useState<Record<string, string>>({});
  const [fixedText, setFixedText] = useState<Record<string, string>>({});

  const [advanced, setAdvanced] = useState(false);
  const [repeats, setRepeats] = useState(false);
  const amount = Number(amountText.replace(',', '.'));
  const isAmountValid =
    /^\d+(?:[.,]\d{0,2})?$/.test(amountText) &&
    Number.isSafeInteger(Math.round(amount * 100)) &&
    amount > 0;

  const paidTotal = useMemo(
    () =>
      payerIds.reduce((sum, id) => sum + (Number((paidText[id] ?? '').replace(',', '.')) || 0), 0),
    [payerIds, paidText],
  );
  const paidMismatch =
    payerIds.length > 1 &&
    isAmountValid &&
    Math.round(paidTotal * 100) !== Math.round(amount * 100);

  const fixedTotal = useMemo(
    () =>
      Object.values(fixedText).reduce(
        (sum, value) => sum + (Number(value.replace(',', '.')) || 0),
        0,
      ),
    [fixedText],
  );
  const fixedMismatch =
    splitType === 'fixed' &&
    isAmountValid &&
    Math.round(fixedTotal * 100) !== Math.round(amount * 100);

  const marketCategoryId = useMemo(
    () =>
      categories.find(
        (category) =>
          category.icon === 'shopping' || category.name.trim().toLocaleLowerCase('tr') === 'market',
      )?.id ?? null,
    [categories],
  );

  const selectedCategoryId = categoryId === undefined ? marketCategoryId : categoryId;

  const canSubmit =
    title.trim().length > 0 &&
    !!currentMemberId &&
    isAmountValid &&
    payerIds.length > 0 &&
    !paidMismatch &&
    (payerIds.length === 1 ||
      payerIds.every(
        (id) =>
          /^\d+(?:[.,]\d{0,2})?$/.test(paidText[id] ?? '') &&
          Number(paidText[id].replace(',', '.')) > 0,
      )) &&
    (splitType !== 'fixed' ||
      Object.values(fixedText).every((v) => !v || /^\d+(?:[.,]\d{0,2})?$/.test(v))) &&
    (splitType !== 'shares' || Object.values(sharesText).every((v) => !v || /^\d+$/.test(v))) &&
    !fixedMismatch &&
    (splitType !== 'equal' || participantIds.length > 0) &&
    (splitType !== 'shares' || Object.values(sharesText).some((value) => Number(value) > 0));

  // The remainder from an uneven split lands on the first selected payer —
  // arbitrary among multiple payers, but it has to land somewhere exact.
  const remainderMemberId = payerIds[0];

  const splits =
    !isAmountValid ||
    !payerIds.length ||
    (splitType === 'shares' && !Object.values(sharesText).some((x) => Number(x) > 0)) ||
    (splitType === 'equal' && !participantIds.length)
      ? []
      : splitType === 'equal'
        ? computeEqualSplit(amount, participantIds, remainderMemberId)
        : splitType === 'shares'
          ? computeSharesSplit(
              amount,
              new Map(
                members
                  .map((m): [string, number] => [m.id, Number(sharesText[m.id]) || 0])
                  .filter(([, shares]) => shares > 0),
              ),
              remainderMemberId,
            )
          : members.map((m) => ({
              memberId: m.id,
              amountOwed: Number((fixedText[m.id] ?? '0').replace(',', '.')) || 0,
              shares: null,
            }));

  const preview = splits
    .filter((s) => s.amountOwed > 0)
    .map(
      (s) =>
        (members.find((m) => m.id === s.memberId)?.name ?? '—') +
        ' ' +
        formatMoney(s.amountOwed, currencyCode, i18n.language),
    );
  function resetAndClose() {
    if (pending) return;
    setAdvanced(false);
    setRepeats(false);
    setItemsText('');
    setReceipt(null);
    setTitle('');
    setAmountText('');
    setCurrencyCode('TRY');
    setCurrencyMenuOpen(false);
    setCategoryId(undefined);
    setSplitType('equal');
    setSharesText({});
    setFixedText({});
    setPaidText({});
    onClose();
  }

  async function handleSubmit() {
    if (!householdId || !canSubmit || pending) return;
    const items = itemsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    if (items.length > 50 || items.some((line) => line.length > 200)) {
      showAlert(t('expenses.itemsInvalid'));
      return;
    }

    if (
      splits.length === 0 ||
      Math.round(sumSplitAmounts(splits) * 100) !== Math.round(amount * 100)
    ) {
      showAlert(t('expenses.splitMismatch'));
      return;
    }

    const payments =
      payerIds.length === 1
        ? [{ memberId: payerIds[0], amountPaid: amount }]
        : payerIds.map((id) => ({
            memberId: id,
            amountPaid: Number((paidText[id] ?? '0').replace(',', '.')) || 0,
          }));

    try {
      if (editingExpense) {
        await updateExpense.mutateAsync({
          expenseId: editingExpense.id,
          categoryId: selectedCategoryId,
          title: title.trim(),
          totalAmount: Math.round(amount * 100) / 100,
          currencyCode,
          splitType,
          splits,
          payments,
          items,
        });
      } else {
        await createExpense.mutateAsync({
          householdId,
          categoryId: selectedCategoryId,
          title: title.trim(),
          totalAmount: Math.round(amount * 100) / 100,
          currencyCode,
          splitType,
          splits,
          payments,
          items,
          receipt,
        });
      }
      resetAndClose();
    } catch (error) {
      showAlert(t(getExpenseErrorMessageKey(error)));
    }
  }

  function loadExpense(source: ExpenseWithSplits) {
    if (!editing && (title || itemsText || receipt || amountText)) return;
    setTitle(source.title);
    setAmountText(String(source.total_amount));
    setCurrencyCode(normalizeCurrencyCode(source.currency_code));
    setCategoryId(source.category_id);
    setSplitType(source.split_type as SplitType);
    setPayerIds(source.expense_payments.map((p) => p.member_id));
    setPaidText(
      Object.fromEntries(source.expense_payments.map((p) => [p.member_id, String(p.amount_paid)])),
    );
    setParticipantIds(source.expense_splits.map((s) => s.member_id));
    setSharesText(
      Object.fromEntries(
        source.expense_splits
          .filter((s) => s.shares !== null)
          .map((s) => [s.member_id, String(s.shares)]),
      ),
    );
    setFixedText(
      Object.fromEntries(source.expense_splits.map((s) => [s.member_id, String(s.amount_owed)])),
    );
    setItemsText(
      [...source.expense_line_items]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((item) => item.name)
        .join('\n'),
    );
    // The photo is not editable here, so it is never loaded into the form.
    setReceipt(null);
    setAdvanced(true);
    setRepeats(false);
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={resetAndClose}
      onShow={() => {
        // Re-sync each time the modal opens (household membership can change
        // between opens) rather than only once on mount.
        if (editingExpense) {
          loadExpense(editingExpense);
          return;
        }
        if (shopping) {
          setTitle(t('ui.shopping'));
          setItemsText(shopping.names.join('\n'));
        }
        setPayerIds(currentMemberId ? [currentMemberId] : []);
        setParticipantIds(members.map((m) => m.id));
        setCurrencyCode('TRY');
        setCategoryId(shopping ? shopping.categoryId : undefined);
      }}
    >
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.container}>
          <SheetHeader
            title={editing ? t('expenses.editTitle') : t('expenses.addTitle')}
            onClose={resetAndClose}
          />
          <ScrollView
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={styles.form}
            keyboardShouldPersistTaps="handled"
          >
            {!editing &&
              !shopping &&
              previous.length > 0 &&
              !title &&
              !receipt &&
              !itemsText &&
              !amountText && (
                <View>
                  <Pressable
                    style={styles.disclosure}
                    onPress={() => setRepeats(!repeats)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: repeats }}
                  >
                    <ThemedText themeColor="accent" type="smallBold">
                      {t('ui.repeat')}
                    </ThemedText>
                    <AppSymbol
                      name={
                        repeats
                          ? { ios: 'chevron.up', android: 'expand_less' }
                          : { ios: 'chevron.down', android: 'expand_more' }
                      }
                      size={18}
                      tintColor={theme.accent}
                    />
                  </Pressable>
                  {repeats &&
                    previous.map((x) => (
                      <Pressable
                        key={x.id}
                        accessibilityRole="button"
                        onPress={() => loadExpense(x)}
                        style={styles.disclosure}
                      >
                        <ThemedText style={{ flex: 1 }}>{x.title}</ThemedText>
                        <ThemedText type="small">
                          {formatMoney(
                            x.total_amount,
                            normalizeCurrencyCode(x.currency_code),
                            i18n.language,
                          )}
                        </ThemedText>
                      </Pressable>
                    ))}
                </View>
              )}
            <TextField
              label={t('expenses.titleLabel')}
              placeholder={t('expenses.titlePlaceholder')}
              value={title}
              onChangeText={setTitle}
              autoCapitalize="sentences"
            />
            <View style={styles.amountField}>
              <ThemedText type="small" themeColor="textSecondary">
                {t('expenses.amountLabel')}
              </ThemedText>
              <View style={styles.amountControl}>
                <TextInput
                  placeholder={t('expenses.amountPlaceholder')}
                  placeholderTextColor={theme.textSecondary}
                  value={amountText}
                  onChangeText={setAmountText}
                  keyboardType="decimal-pad"
                  style={[
                    styles.amountInput,
                    {
                      color: theme.text,
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.border,
                    },
                  ]}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('expenses.currencyLabel')}
                  accessibilityValue={{ text: currencyCode }}
                  accessibilityState={{ expanded: currencyMenuOpen }}
                  onPress={() => setCurrencyMenuOpen((open) => !open)}
                  style={[styles.currencyButton, { backgroundColor: theme.backgroundElement }]}
                >
                  <ThemedText type="default" style={styles.currencySymbol}>
                    {CURRENCY_SYMBOLS[currencyCode]}
                  </ThemedText>
                  <AppSymbol
                    name={{ ios: 'chevron.down', android: 'arrow_drop_down' }}
                    size={14}
                    tintColor={theme.textSecondary}
                  />
                </Pressable>
              </View>
              {currencyMenuOpen && (
                <ThemedView type="backgroundElement" style={styles.currencyMenu}>
                  {CURRENCY_CODES.map((code) => (
                    <Pressable
                      key={code}
                      accessibilityRole="menuitem"
                      accessibilityState={{ selected: currencyCode === code }}
                      onPress={() => {
                        setCurrencyCode(code);
                        setCurrencyMenuOpen(false);
                      }}
                      style={[
                        styles.currencyOption,
                        currencyCode === code && { backgroundColor: theme.backgroundSelected },
                      ]}
                    >
                      <ThemedText type="default" style={styles.currencyOptionSymbol}>
                        {CURRENCY_SYMBOLS[code]}
                      </ThemedText>
                    </Pressable>
                  ))}
                </ThemedView>
              )}
            </View>

            <ThemedText type="small" themeColor="textSecondary">
              {t('expenses.categoryLabel')}
            </ThemedText>
            <CategoryPicker
              categories={categories}
              selectedId={selectedCategoryId}
              onSelect={setCategoryId}
              noneLabel={t('list.noCategory')}
            />

            {!editing && (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: advanced }}
                onPress={() => setAdvanced(!advanced)}
                style={styles.disclosure}
              >
                <ThemedText style={{ flex: 1 }} type="smallBold" themeColor="accent">
                  {advanced ? t('ui.hideSplit') : t('ui.changeSplit')}
                </ThemedText>
                <AppSymbol
                  name={
                    advanced
                      ? { ios: 'chevron.up', android: 'expand_less' }
                      : { ios: 'chevron.down', android: 'expand_more' }
                  }
                  size={18}
                  tintColor={theme.accent}
                />
              </Pressable>
            )}
            {(advanced || editing) && (
              <>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('expenses.paidByLabel')}
                </ThemedText>
                <MemberChipRow
                  members={members}
                  selectedIds={payerIds}
                  onToggle={(id) =>
                    setPayerIds((current) =>
                      current.includes(id) ? current.filter((m) => m !== id) : [...current, id],
                    )
                  }
                  multiSelect
                />
                {payerIds.length > 1 && (
                  <ThemedView style={styles.memberInputList}>
                    {payerIds.map((id) => (
                      <ThemedView key={id} type="backgroundElement" style={styles.memberInputRow}>
                        <ThemedText type="default" style={styles.memberInputName}>
                          {members.find((m) => m.id === id)?.name}
                        </ThemedText>
                        <TextInput
                          value={paidText[id] ?? ''}
                          onChangeText={(value) =>
                            setPaidText((current) => ({ ...current, [id]: value }))
                          }
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                          placeholderTextColor={theme.textSecondary}
                          style={[
                            styles.memberInputField,
                            { color: theme.text, borderColor: theme.border },
                          ]}
                        />
                      </ThemedView>
                    ))}
                    {paidMismatch && (
                      <ThemedText type="small" themeColor="danger">
                        {t('expenses.paymentMismatch')}
                      </ThemedText>
                    )}
                  </ThemedView>
                )}

                <ThemedText type="small" themeColor="textSecondary">
                  {t('expenses.splitTypeLabel')}
                </ThemedText>
                <View style={styles.segmentRow}>
                  {(['equal', 'shares', 'fixed'] as const).map((type) => (
                    <Pressable
                      key={type}
                      onPress={() => setSplitType(type)}
                      style={[
                        styles.segment,
                        {
                          backgroundColor:
                            splitType === type ? theme.accent : theme.backgroundElement,
                        },
                      ]}
                    >
                      <ThemedText
                        type="small"
                        themeColor={splitType === type ? 'onAccent' : undefined}
                      >
                        {t(
                          `expenses.split${type === 'equal' ? 'Equal' : type === 'shares' ? 'Shares' : 'Fixed'}`,
                        )}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>

                {splitType === 'equal' && (
                  <>
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('expenses.participantsLabel')}
                    </ThemedText>
                    <MemberChipRow
                      members={members}
                      selectedIds={participantIds}
                      onToggle={(id) =>
                        setParticipantIds((current) =>
                          current.includes(id) ? current.filter((m) => m !== id) : [...current, id],
                        )
                      }
                      multiSelect
                    />
                  </>
                )}

                {splitType === 'shares' && (
                  <ThemedView style={styles.memberInputList}>
                    {members.map((member) => (
                      <ThemedView
                        key={member.id}
                        type="backgroundElement"
                        style={styles.memberInputRow}
                      >
                        <ThemedText type="default" style={styles.memberInputName}>
                          {member.name}
                        </ThemedText>
                        <TextInput
                          value={sharesText[member.id] ?? ''}
                          onChangeText={(value) =>
                            setSharesText((current) => ({ ...current, [member.id]: value }))
                          }
                          keyboardType="number-pad"
                          placeholder="0"
                          placeholderTextColor={theme.textSecondary}
                          style={[
                            styles.memberInputField,
                            { color: theme.text, borderColor: theme.border },
                          ]}
                        />
                      </ThemedView>
                    ))}
                  </ThemedView>
                )}

                {splitType === 'fixed' && (
                  <ThemedView style={styles.memberInputList}>
                    {members.map((member) => (
                      <ThemedView
                        key={member.id}
                        type="backgroundElement"
                        style={styles.memberInputRow}
                      >
                        <ThemedText type="default" style={styles.memberInputName}>
                          {member.name}
                        </ThemedText>
                        <TextInput
                          value={fixedText[member.id] ?? ''}
                          onChangeText={(value) =>
                            setFixedText((current) => ({ ...current, [member.id]: value }))
                          }
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                          placeholderTextColor={theme.textSecondary}
                          style={[
                            styles.memberInputField,
                            { color: theme.text, borderColor: theme.border },
                          ]}
                        />
                      </ThemedView>
                    ))}
                    {fixedMismatch && (
                      <ThemedText type="small" themeColor="danger">
                        {t('expenses.splitMismatch')}
                      </ThemedText>
                    )}
                  </ThemedView>
                )}
              </>
            )}
            <ThemedText type="small" themeColor="textSecondary">
              {t('expenses.paidByLabel')} ·{' '}
              {payerIds.map((id) => members.find((m) => m.id === id)?.name).join(', ') || '—'} ·{' '}
              {t(
                splitType === 'equal'
                  ? 'expenses.splitEqual'
                  : splitType === 'fixed'
                    ? 'expenses.splitFixed'
                    : 'expenses.splitShares',
              )}
            </ThemedText>
            {preview.length > 0 && (
              <ThemedText type="smallBold" accessibilityLiveRegion="polite">
                {preview.join('  ·  ')}
              </ThemedText>
            )}
            <ExpenseAttachments
              key={visible ? 'open' : 'closed'}
              text={itemsText}
              onChangeText={setItemsText}
              photo={receipt}
              onChangePhoto={setReceipt}
              allowPhoto={!editing}
              disabled={pending}
            />
            <PrimaryButton
              label={editing ? t('common.save') : t('common.add')}
              icon={
                editing ? { ios: 'checkmark', android: 'check' } : { ios: 'plus', android: 'add' }
              }
              disabled={!canSubmit || pending}
              onPress={handleSubmit}
            />
          </ScrollView>
        </SafeAreaView>
      </ThemedView>
    </Modal>
  );
}

function MemberChipRow({
  members,
  selectedIds,
  onToggle,
  multiSelect = false,
}: {
  members: MemberRow[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  multiSelect?: boolean;
}) {
  const theme = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
      {members.map((member) => {
        const selected = selectedIds.includes(member.id);
        return (
          <Pressable
            key={member.id}
            onPress={() => onToggle(member.id)}
            style={[
              styles.chip,
              {
                backgroundColor: selected ? theme.accent : theme.backgroundElement,
                borderColor: theme.border,
              },
            ]}
          >
            {multiSelect && (
              <AppSymbol
                name={
                  selected
                    ? { ios: 'checkmark.circle.fill', android: 'check_circle' }
                    : { ios: 'circle', android: 'circle' }
                }
                size={14}
                tintColor={selected ? theme.onAccent : theme.textSecondary}
              />
            )}
            <ThemedText type="small" themeColor={selected ? 'onAccent' : undefined}>
              {member.name}
            </ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  disclosure: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    gap: 8,
  },
  form: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.six,
    gap: Spacing.two,
  },
  amountField: { gap: Spacing.one, zIndex: 2 },
  amountControl: { flexDirection: 'row', gap: Spacing.two, alignItems: 'stretch' },
  amountInput: {
    flex: 1,
    minWidth: 0,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
  },
  currencyButton: {
    width: 64,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
    borderRadius: Spacing.three,
  },
  currencySymbol: { fontWeight: '700' },
  currencyMenu: {
    position: 'absolute',
    right: 0,
    top: 72,
    width: 112,
    borderRadius: Spacing.three,
    padding: Spacing.one,
    ...CardShadow,
  },
  currencyOption: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.two,
  },
  currencyOptionSymbol: { width: 20, textAlign: 'center', fontWeight: '700' },
  chipRow: {
    flexDirection: 'row',
    marginBottom: Spacing.one,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Spacing.five,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    marginRight: Spacing.two,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginBottom: Spacing.one,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
  memberInputList: {
    gap: Spacing.two,
  },
  memberInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.two,
    borderRadius: Spacing.three,
    ...CardShadow,
    gap: Spacing.two,
  },
  memberInputName: {
    flex: 1,
  },
  memberInputField: {
    width: 80,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    textAlign: 'right',
    fontSize: 16,
  },
});
