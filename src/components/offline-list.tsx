import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { AppSymbol } from '@/components/app-symbol';
import { useShoppingQueue, shoppingCacheKey, type ShoppingCache } from '@/hooks/use-shopping-queue';
import { useTheme } from '@/hooks/use-theme';
import { showAlert } from '@/lib/alert';

export function OfflineList({ uid, onRetry }: { uid: string; onRetry: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const cache = useQuery({
    queryKey: ['offline-list', uid],
    gcTime: 0,
    queryFn: async () => {
      const text = await AsyncStorage.getItem(shoppingCacheKey(uid));
      return text ? (JSON.parse(text) as ShoppingCache) : null;
    },
  });
  const queue = useShoppingQueue(
    cache.data?.householdId,
    uid,
    cache.data?.member,
    cache.data?.items,
    true,
  );
  async function add() {
    setSaving(true);
    try {
      await queue.add([title.trim()], null, null);
      setTitle('');
    } catch {
      showAlert(t('ui.listError'));
    } finally {
      setSaving(false);
    }
  }
  return (
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1, padding: 20, gap: 12 }}>
        <ThemedText type="subtitle">{t('list.shared')}</ThemedText>
        <ThemedText themeColor="textSecondary">
          {cache.data ? t('ui.offline') : t('household.loadError')}
        </ThemedText>
        {cache.data && (
          <>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <TextField
                  label={t('list.itemNameLabel')}
                  value={title}
                  maxLength={200}
                  onChangeText={setTitle}
                  editable={!saving}
                />
              </View>
              <PrimaryButton
                label={t('common.add')}
                disabled={saving || !title.trim() || !queue.ready}
                onPress={add}
              />
            </View>
            {queue.pending.length > 0 && (
              <ThemedText type="small">
                {t('ui.pending', { count: queue.pending.length })}
              </ThemedText>
            )}
            <FlatList
              data={queue.items.filter((x) => !x.list_owner_user_id)}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: item.is_purchased }}
                  disabled={!queue.ready}
                  style={{ minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 12 }}
                  onPress={() => queue.mark(item).catch(() => showAlert(t('ui.listError')))}
                >
                  <AppSymbol
                    name={
                      item.is_purchased
                        ? { ios: 'checkmark.circle.fill', android: 'check_circle' }
                        : { ios: 'circle', android: 'circle' }
                    }
                    size={22}
                    tintColor={item.is_purchased ? theme.success : theme.textSecondary}
                  />
                  <ThemedText
                    style={{
                      flex: 1,
                      textDecorationLine: item.is_purchased ? 'line-through' : 'none',
                    }}
                  >
                    {item.name}
                  </ThemedText>
                </Pressable>
              )}
            />
          </>
        )}
        <PrimaryButton label={t('common.retry')} onPress={onRetry} />
      </SafeAreaView>
    </ThemedView>
  );
}
