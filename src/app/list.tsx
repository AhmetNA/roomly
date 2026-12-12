import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddExpenseModal } from '@/components/add-expense-modal';
import { UndoNotice } from '@/components/undo-notice';
import { useShoppingSync } from '@/components/shopping-sync';
import { AddShoppingItemModal } from '@/components/add-shopping-item-modal';
import { AppSymbol, type AppSymbolName } from '@/components/app-symbol';
import { EmptyState } from '@/components/empty-state';
import { FloatingActionButton } from '@/components/floating-action-button';
import { CollapseAllButton } from '@/components/header-search';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { getCategoryIconSymbol } from '@/constants/category-icons';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { useCategoriesQuery, useCategoriesRealtime } from '@/hooks/use-categories';
import { useHouseholdQuery, useMembersQuery } from '@/hooks/use-household';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import { useSession } from '@/hooks/use-session';
import {
  useUpdateShoppingItemMutation,
  useRemoveShoppingItemMutation,
  useShoppingItemsQuery,
} from '@/hooks/use-shopping-items';
import { useTheme } from '@/hooks/use-theme';
import { showAlert } from '@/lib/alert';
import type { ShoppingItemRow } from '@/lib/api/shopping-items';

const UNCATEGORIZED_KEY = 'uncategorized';
const PURCHASED_KEY = 'purchased';
const SHARED_SCOPE = 'shared';

// Purchased items are history, so that section starts collapsed until opened.
function isSectionCollapsed(collapsed: Record<string, boolean>, key: string): boolean {
  return collapsed[key] ?? key === PURCHASED_KEY;
}

type ListSection = {
  key: string;
  title: string;
  icon: AppSymbolName | null;
  sortOrder: number;
  count: number;
  data: ShoppingItemRow[];
};

export default function ShoppingListScreen() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const [addButtonInset, setAddButtonInset] = useState(0);
  const session = useSession();

  const householdQuery = useHouseholdQuery();
  const household = householdQuery.data;
  const householdId = household?.id;
  const membersQuery = useMembersQuery(householdId);
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);
  const categoriesQuery = useCategoriesQuery(householdId);
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const itemsQuery = useShoppingItemsQuery(householdId);
  const isLoading = itemsQuery.isLoading || membersQuery.isLoading;
  useCategoriesRealtime(householdId);

  const { refreshing, onRefresh } = usePullRefresh([
    membersQuery.refetch,
    categoriesQuery.refetch,
    itemsQuery.refetch,
  ]);

  const updateItem = useUpdateShoppingItemMutation(householdId);
  const removeItem = useRemoveShoppingItemMutation(householdId);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<ShoppingItemRow | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [selectedScope, setSelectedScope] = useState<string>(SHARED_SCOPE);

  const currentMemberId = members.find((member) => member.user_id === session?.user.id)?.id;

  const queue = useShoppingSync();
  const { items } = queue;
  const [undo, setUndo] = useState<string | null>(null);
  const [selection, setSelection] = useState<string[] | null>(null);
  const [basket, setBasket] = useState<{ names: string[]; categoryId: string | null }>();
  async function mark(item: ShoppingItemRow) {
    try {
      await queue.mark(item);
      setUndo(item.is_purchased ? null : item.id);
    } catch {
      showAlert(t('ui.listError'));
    }
  }
  const categoryById = useMemo(() => {
    const map = new Map<string, (typeof categories)[number]>();
    for (const category of categories) map.set(category.id, category);
    return map;
  }, [categories]);

  const memberNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const member of members) map.set(member.id, member.name);
    return map;
  }, [members]);

  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }),
    [i18n.language],
  );

  const claimedMembers = useMemo(
    () => members.filter((member) => member.user_id !== null),
    [members],
  );
  const orphanedOwnerIds = useMemo(() => {
    const claimedOwnerIds = new Set(claimedMembers.map((member) => member.user_id));
    return Array.from(
      new Set(
        items
          .map((item) => item.list_owner_user_id)
          .filter(
            (ownerId): ownerId is string => ownerId !== null && !claimedOwnerIds.has(ownerId),
          ),
      ),
    );
  }, [claimedMembers, items]);
  const filteredItems = useMemo(
    () =>
      items.filter((item) =>
        selectedScope === SHARED_SCOPE
          ? item.list_owner_user_id === null
          : item.list_owner_user_id === selectedScope,
      ),
    [items, selectedScope],
  );

  const undoItem = filteredItems.find(
    (item) => item.id === undo && item.is_purchased && item.purchased_by === currentMemberId,
  );
  const selected = filteredItems.filter(
    (item) => item.is_purchased && selection?.includes(item.id),
  );
  const purchased = filteredItems.filter((x) => x.is_purchased);
  function openBasket() {
    if (!selected.length) return;
    setBasket({
      names: selected.map((x) => x.name),
      categoryId: selected.every((x) => x.category_id === selected[0].category_id)
        ? selected[0].category_id
        : null,
    });
    setSelection(null);
  }
  function scope(id: string) {
    setUndo(null);
    setSelection(null);
    setSelectedScope(id);
  }
  const sections = useMemo<ListSection[]>(() => {
    const toBuy = filteredItems.filter((item) => !item.is_purchased);
    const purchased = filteredItems.filter((item) => item.is_purchased);

    // Sections come from the items, not from the category list: otherwise every
    // unused category would render an empty dropdown.
    const keys = Array.from(new Set(toBuy.map((item) => item.category_id ?? UNCATEGORIZED_KEY)));

    const categorySections = keys
      .map((key) => {
        const category = key === UNCATEGORIZED_KEY ? undefined : categoryById.get(key);
        const data = toBuy.filter((item) => (item.category_id ?? UNCATEGORIZED_KEY) === key);
        return {
          key,
          title: category?.name ?? t('list.noCategory'),
          icon: category ? getCategoryIconSymbol(category.icon) : null,
          sortOrder: category?.sort_order ?? Number.MAX_SAFE_INTEGER,
          count: data.length,
          data,
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, i18n.language));

    if (purchased.length === 0) return categorySections;

    return [
      ...categorySections,
      {
        key: PURCHASED_KEY,
        title: t('list.purchasedSection'),
        icon: { ios: 'checkmark.circle.fill', android: 'check_circle' } as AppSymbolName,
        sortOrder: Number.MAX_SAFE_INTEGER,
        count: purchased.length,
        data: purchased,
      },
    ];
  }, [filteredItems, categoryById, t, i18n.language]);

  const allCollapsed =
    sections.length > 0 && sections.every((section) => isSectionCollapsed(collapsed, section.key));

  // Collapsing only empties a section's data so its header stays visible.
  const visibleSections = useMemo(
    () =>
      sections.map((section) =>
        isSectionCollapsed(collapsed, section.key) ? { ...section, data: [] } : section,
      ),
    [sections, collapsed],
  );

  function handleLongPress(item: ShoppingItemRow) {
    if (
      queue.pending.some((change) =>
        change.kind === 'add'
          ? change.rows.some((x) => x.id === item.id)
          : change.before.id === item.id,
      )
    ) {
      showAlert(t('ui.pending', { count: queue.pending.length }));
      return;
    }
    showAlert(item.name, undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('list.editItemTitle'),
        onPress: () => {
          setEditingItem(item);
          setModalVisible(true);
        },
      },
      { text: t('common.delete'), style: 'destructive', onPress: () => handleDelete(item) },
    ]);
  }

  function handleDelete(item: ShoppingItemRow) {
    showAlert(t('list.deleteItemConfirm'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => removeItem.mutate(item.id, { onError: () => showAlert(t('ui.listError')) }),
      },
    ]);
  }

  if ((!itemsQuery.data && itemsQuery.isError) || (!membersQuery.data && membersQuery.isError)) {
    return (
      <ThemedView style={[styles.container, styles.centered]}>
        <ThemedText>{t('household.loadError')}</ThemedText>
        <Pressable accessibilityRole="button" onPress={onRefresh} style={{ padding: 16 }}>
          <ThemedText themeColor="accent">{t('common.retry')}</ThemedText>
        </Pressable>
      </ThemedView>
    );
  }
  if (isLoading) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={[styles.safeArea, styles.centered]} edges={['top']}>
          <ActivityIndicator color={theme.accent} />
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader
          title={t('list.title')}
          refreshing={refreshing}
          onRefresh={onRefresh}
          actions={
            !selection && sections.length > 1 ? (
              <CollapseAllButton
                collapsed={allCollapsed}
                onPress={() =>
                  setCollapsed(
                    Object.fromEntries(sections.map((section) => [section.key, !allCollapsed])),
                  )
                }
              />
            ) : null
          }
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.scopeTabsViewport}
          contentContainerStyle={styles.scopeTabs}
          accessibilityRole="tablist"
        >
          <ScopeTab
            label={t('list.shared')}
            selected={selectedScope === SHARED_SCOPE}
            onPress={() => scope(SHARED_SCOPE)}
          />
          {claimedMembers.map((member) => (
            <ScopeTab
              key={member.id}
              label={member.name}
              selected={selectedScope === member.user_id}
              onPress={() => scope(member.user_id!)}
            />
          ))}
          {orphanedOwnerIds.map((ownerId, index) => (
            <ScopeTab
              key={ownerId}
              label={t('list.formerMemberList', { number: index + 1 })}
              selected={selectedScope === ownerId}
              onPress={() => scope(ownerId)}
            />
          ))}
        </ScrollView>
        {(queue.failed || queue.storageError || queue.conflict || itemsQuery.isError) && (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              queue.clearConflict();
              void queue.retry();
              void itemsQuery.refetch();
            }}
            style={styles.toolbar}
          >
            <ThemedText type="small" style={{ flex: 1 }}>
              {queue.storageError
                ? t('ui.listError')
                : queue.conflict
                  ? t('ui.conflict')
                  : queue.pending.length
                    ? t('ui.pending', { count: queue.pending.length })
                    : t('ui.offline')}
            </ThemedText>
            <ThemedText type="smallBold" themeColor="accent">
              {t('common.refresh')}
            </ThemedText>
          </Pressable>
        )}
        {undoItem && !selection && (
          <UndoNotice
            key={undoItem.id}
            label={undoItem.name}
            onUndo={() => void mark(undoItem)}
            onDismiss={() => setUndo(null)}
          />
        )}
        {(purchased.length > 0 || selection) && (
          <View style={styles.toolbar}>
            {selection ? (
              <Pressable
                accessibilityRole="button"
                style={styles.action}
                onPress={() => setSelection(null)}
              >
                <ThemedText type="small" themeColor="textSecondary">
                  {t('common.cancel')}
                </ThemedText>
              </Pressable>
            ) : (
              <ThemedText type="small" themeColor="textSecondary">
                {t('ui.left', { count: filteredItems.length - purchased.length })}
              </ThemedText>
            )}
            <Pressable
              accessibilityRole="button"
              disabled={!!selection && !selected.length}
              style={styles.action}
              onPress={() => {
                if (selection) {
                  openBasket();
                  return;
                }
                setSelection([]);
                setCollapsed((prev) => ({ ...prev, [PURCHASED_KEY]: false }));
              }}
            >
              <ThemedText
                type="smallBold"
                themeColor={selection && !selected.length ? 'textSecondary' : 'accent'}
              >
                {selection ? t('ui.convertCount', { count: selected.length }) : t('ui.convert')}
              </ThemedText>
            </Pressable>
          </View>
        )}
        <SectionList
          key={selection ? 'choose' : 'browse'}
          sections={
            selection ? visibleSections.filter((x) => x.key === PURCHASED_KEY) : visibleSections
          }
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: selection ? BottomTabInset + 32 : addButtonInset + Spacing.two },
            filteredItems.length === 0 && styles.listContentEmpty,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.accent}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={{ ios: 'cart', android: 'shopping_cart' }}
              title={t(selectedScope === SHARED_SCOPE ? 'list.empty' : 'list.personalEmpty')}
            />
          }
          renderSectionHeader={({ section }) => {
            const isCollapsed = isSectionCollapsed(collapsed, section.key);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: !isCollapsed }}
                onPress={() => setCollapsed((prev) => ({ ...prev, [section.key]: !isCollapsed }))}
                style={[styles.sectionHeader, { backgroundColor: theme.background }]}
              >
                {section.icon && (
                  <AppSymbol name={section.icon} size={16} tintColor={theme.textSecondary} />
                )}
                <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionTitle}>
                  {selection ? t('ui.choose') : section.title}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {section.count}
                </ThemedText>
                <AppSymbol
                  name={
                    isCollapsed
                      ? { ios: 'chevron.down', android: 'expand_more' }
                      : { ios: 'chevron.up', android: 'expand_less' }
                  }
                  size={16}
                  tintColor={theme.textSecondary}
                />
              </Pressable>
            );
          }}
          renderItem={({ item }) => {
            const category = item.category_id ? categoryById.get(item.category_id) : undefined;
            const categoryIcon = category ? getCategoryIconSymbol(category.icon) : null;

            const checked = selection ? selection.includes(item.id) : item.is_purchased;
            return (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                disabled={!queue.ready || !currentMemberId}
                onLongPress={selection ? undefined : () => handleLongPress(item)}
                onPress={() => {
                  if (selection) {
                    if (!checked && selection.length >= 50) {
                      showAlert(t('list.itemsInvalid'));
                      return;
                    }
                    setSelection(
                      checked ? selection.filter((id) => id !== item.id) : [...selection, item.id],
                    );
                    return;
                  }
                  void mark(item);
                }}
              >
                <ThemedView style={[styles.itemRow, { borderColor: theme.border }]}>
                  <AppSymbol
                    name={
                      checked
                        ? { ios: 'checkmark.circle.fill', android: 'check_circle' }
                        : { ios: 'circle', android: 'circle' }
                    }
                    size={22}
                    tintColor={checked ? theme.success : theme.textSecondary}
                  />
                  <View style={styles.itemInfo}>
                    <ThemedText
                      type="default"
                      themeColor={!selection && item.is_purchased ? 'textSecondary' : 'text'}
                      style={!selection && item.is_purchased ? styles.itemNamePurchased : undefined}
                    >
                      {item.name}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('list.addedBy', {
                        name: item.added_by ? (memberNameById.get(item.added_by) ?? '—') : '—',
                      })}
                    </ThemedText>
                    {item.is_purchased && category && categoryIcon && (
                      <View style={styles.categoryRow}>
                        <AppSymbol
                          name={{ ios: categoryIcon.ios, android: categoryIcon.android }}
                          size={12}
                          tintColor={theme.textSecondary}
                        />
                        <ThemedText type="small" themeColor="textSecondary">
                          {category.name}
                        </ThemedText>
                      </View>
                    )}
                    {item.is_purchased && item.purchased_at && (
                      <ThemedText type="small" themeColor="textSecondary">
                        {item.purchased_by ? memberNameById.get(item.purchased_by) : '—'} ·{' '}
                        {dateFormatter.format(new Date(item.purchased_at))}
                      </ThemedText>
                    )}
                  </View>
                </ThemedView>
              </Pressable>
            );
          }}
        />
      </SafeAreaView>
      {!selection && queue.ready && (
        <FloatingActionButton
          onInsetChange={setAddButtonInset}
          accessibilityLabel={t('list.addButton')}
          onPress={() => setModalVisible(true)}
        />
      )}
      {!!basket && (
        <AddExpenseModal
          visible
          householdId={householdId}
          members={members}
          currentMemberId={currentMemberId}
          editingExpense={null}
          shopping={basket}
          onClose={() => setBasket(undefined)}
        />
      )}

      <AddShoppingItemModal
        visible={modalVisible}
        householdId={householdId}
        editingItem={editingItem}
        currentUserId={session?.user.id}
        currentUserName={members.find((member) => member.user_id === session?.user.id)?.name}
        editingOwnerName={
          members.find((member) => member.user_id === editingItem?.list_owner_user_id)?.name
        }
        onClose={() => {
          setModalVisible(false);
          setEditingItem(null);
        }}
        onUpdate={async (id, name, categoryId) => {
          await updateItem.mutateAsync({ id, name, categoryId });
        }}
        onSubmit={async (names, categoryId, listOwnerUserId) => {
          await queue.add(names, categoryId, listOwnerUserId);
          scope(listOwnerUserId ?? SHARED_SCOPE);
          setCollapsed((prev) => ({ ...prev, [categoryId ?? UNCATEGORIZED_KEY]: false }));
        }}
      />
    </ThemedView>
  );
}

function ScopeTab({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.scopeTab,
        { backgroundColor: selected ? theme.accent : theme.backgroundElement },
      ]}
    >
      <ThemedText type="smallBold" themeColor={selected ? 'onAccent' : undefined}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    flexWrap: 'wrap',
    gap: 6,
    minHeight: 44,
  },
  action: { minHeight: 44, justifyContent: 'center' },
  scopeTabs: {
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
    gap: Spacing.two,
  },
  scopeTabsViewport: {
    flexGrow: 0,
    flexShrink: 0,
  },
  scopeTab: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: 20,
  },
  listContent: {
    paddingHorizontal: Spacing.four,
  },
  listContentEmpty: {
    flexGrow: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    marginTop: Spacing.one,
  },
  sectionTitle: {
    flex: 1,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemInfo: {
    flex: 1,
    gap: Spacing.half,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
  },
  itemNamePurchased: {
    textDecorationLine: 'line-through',
  },
});
