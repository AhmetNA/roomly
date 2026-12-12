import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DeleteAccountPanel } from '@/components/delete-account-panel';
import { ActivitySheet } from '@/components/activity-sheet';
import { AppSymbol } from '@/components/app-symbol';
import { PrimaryButton } from '@/components/primary-button';
import { RentDayModal } from '@/components/rent-day-modal';
import { SafetyCenterButton } from '@/components/safety-center';
import { PolicyLinks } from '@/components/policy-links';
import { ScreenHeader } from '@/components/screen-header';
import { SheetHeader } from '@/components/sheet-header';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import {
  useAddUnclaimedMemberMutation,
  useHouseholdQuery,
  useHouseholdRealtime,
  useLeaveHouseholdMutation,
  useMembersQuery,
  useUpdateMemberMutation,
} from '@/hooks/use-household';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import { useSession } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { showAlert } from '@/lib/alert';
import { getAuthErrorMessageKey, signOut } from '@/lib/api/auth';
import type { MemberRow } from '@/lib/api/household';
import { isValidIban } from '@/lib/iban';

export default function PeopleScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const session = useSession();

  const householdQuery = useHouseholdQuery();
  const household = householdQuery.data;
  const membersQuery = useMembersQuery(household?.id);
  const { data: members = [], isLoading } = membersQuery;
  const updateMember = useUpdateMemberMutation(household?.id);
  const leaveHousehold = useLeaveHouseholdMutation();
  const addMember = useAddUnclaimedMemberMutation(household?.id);
  const [history, showHistory] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  useHouseholdRealtime(household?.id);

  const { refreshing, onRefresh } = usePullRefresh([householdQuery.refetch, membersQuery.refetch]);

  const currentUserId = session?.user.id;
  const [editingMember, setEditingMember] = useState<MemberRow | null>(null);
  const [rentDayVisible, setRentDayVisible] = useState(false);

  async function copyToClipboard(value: string, message: string) {
    await Clipboard.setStringAsync(value);
    showAlert(message);
  }

  function handleLeaveHousehold() {
    showAlert(t('people.leaveHousehold'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('people.leaveHousehold'),
        style: 'destructive',
        onPress: () => leaveHousehold.mutate(),
      },
    ]);
  }

  function handleSignOut() {
    showAlert(t('people.signOut'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('people.signOut'), style: 'destructive', onPress: () => signOut() },
    ]);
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
      <SafeAreaView
        style={styles.safeArea}
        edges={Platform.OS === 'ios' ? ['top', 'bottom'] : ['top']}
      >
        <ScreenHeader
          actions={
            <Pressable
              accessibilityRole="button"
              onPress={() => showHistory(true)}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <ThemedText type="smallBold" themeColor="accent">
                {t('ui.history')}
              </ThemedText>
            </Pressable>
          }
          title={t('people.title')}
          refreshing={refreshing}
          onRefresh={onRefresh}
        />
        <FlatList
          ListHeaderComponent={
            <PrimaryButton
              label={t('people.addMember')}
              variant="secondary"
              icon={{ ios: 'person.badge.plus', android: 'person_add' }}
              onPress={() => setAddingMember(true)}
            />
          }
          data={members}
          keyExtractor={(member) => member.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.accent}
            />
          }
          renderItem={({ item }) => {
            const isSelf = item.user_id === currentUserId;
            return (
              <ThemedView
                style={[
                  styles.memberRow,
                  {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderColor: theme.border,
                    gap: 10,
                  },
                ]}
              >
                <ThemedText
                  accessible={false}
                  type="smallBold"
                  style={{
                    width: 36,
                    fontSize: 17,
                    textAlign: 'center',
                    color: [theme.accent, theme.success, theme.textSecondary][
                      (item.name.charCodeAt(0) || 0) % 3
                    ],
                  }}
                >
                  {item.name
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((s) => Array.from(s)[0])
                    .join('')
                    .toLocaleUpperCase('tr')}
                </ThemedText>
                <View style={styles.memberInfo}>
                  <View style={styles.memberHeader}>
                    <ThemedText type="default" style={styles.memberName}>
                      {item.name} {isSelf ? t('people.you') : ''}
                    </ThemedText>
                    {isSelf && (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setEditingMember(item)}
                        hitSlop={{ top: 8, left: 8, right: 8 }}
                      >
                        <ThemedText type="link" themeColor="accent">
                          {t('people.edit')}
                        </ThemedText>
                      </Pressable>
                    )}
                  </View>
                  {item.iban ? (
                    <Pressable
                      onPress={() => copyToClipboard(item.iban ?? '', t('people.ibanCopied'))}
                      style={styles.ibanRow}
                    >
                      <ThemedText type="small" themeColor="textSecondary" style={{ flexShrink: 1 }}>
                        {item.iban.replace(/(.{4})(?=.{4,})/g, '$1\u200b')}
                      </ThemedText>
                      <AppSymbol
                        name={{ ios: 'doc.on.doc', android: 'content_copy' }}
                        size={13}
                        tintColor={theme.textSecondary}
                      />
                    </Pressable>
                  ) : (
                    <ThemedText type="small" themeColor="textSecondary">
                      {t(
                        item.account_deleted_at
                          ? 'accountDeletion.archivedMember'
                          : item.user_id === null
                            ? 'people.unclaimed'
                            : 'people.ibanMissing',
                      )}
                    </ThemedText>
                  )}
                </View>
              </ThemedView>
            );
          }}
          ListFooterComponent={
            household ? (
              <ThemedView type="backgroundElement" style={styles.householdCard}>
                <ThemedText type="smallBold" themeColor="textSecondary">
                  {t('people.householdSection').toUpperCase()}
                </ThemedText>
                <ThemedText type="default" style={styles.householdName}>
                  {household.name}
                </ThemedText>
                <Pressable
                  onPress={() =>
                    copyToClipboard(household.invite_code, t('people.inviteCodeCopied'))
                  }
                  style={styles.ibanRow}
                >
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('people.inviteCode')}: {household.invite_code}
                  </ThemedText>
                  <AppSymbol
                    name={{ ios: 'doc.on.doc', android: 'content_copy' }}
                    size={13}
                    tintColor={theme.textSecondary}
                  />
                </Pressable>
                <Pressable
                  onPress={() => setRentDayVisible(true)}
                  accessibilityRole="button"
                  style={styles.rentRow}
                >
                  <AppSymbol
                    name={{ ios: 'calendar', android: 'calendar_month' }}
                    size={18}
                    tintColor={theme.accent}
                  />
                  <ThemedText type="small" style={styles.rentLabel}>
                    {t('people.rentDay')}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {household.rent_day
                      ? t('people.rentDayValue', { day: household.rent_day })
                      : t('people.rentDayOff')}
                  </ThemedText>
                  <AppSymbol
                    name={{ ios: 'chevron.right', android: 'chevron_right' }}
                    size={14}
                    tintColor={theme.textSecondary}
                  />
                </Pressable>
                <Pressable onPress={handleLeaveHousehold} style={styles.leaveButton}>
                  <ThemedText type="small" themeColor="danger">
                    {t('people.leaveHousehold')}
                  </ThemedText>
                </Pressable>
                <Pressable onPress={handleSignOut} style={styles.leaveButton}>
                  <ThemedText type="small" themeColor="danger">
                    {t('people.signOut')}
                  </ThemedText>
                </Pressable>
                <SafetyCenterButton householdId={household.id} />
                <PolicyLinks />
                <DeleteAccountPanel />
              </ThemedView>
            ) : null
          }
        />
      </SafeAreaView>

      {history && household && (
        <ActivitySheet
          householdId={household.id}
          members={members}
          onClose={() => showHistory(false)}
        />
      )}
      {rentDayVisible && household && (
        <RentDayModal
          householdId={household.id}
          rentDay={household.rent_day}
          onClose={() => setRentDayVisible(false)}
        />
      )}

      <Modal
        visible={addingMember}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (!addMember.isPending) setAddingMember(false);
        }}
      >
        <ThemedView style={styles.container}>
          <SafeAreaView style={styles.safeArea}>
            <SheetHeader
              title={t('people.addMember')}
              onClose={() => {
                if (!addMember.isPending) setAddingMember(false);
              }}
            />
            <View style={styles.modalForm}>
              <TextField
                label={t('people.nameLabel')}
                value={newMemberName}
                onChangeText={setNewMemberName}
                maxLength={100}
                autoCapitalize="words"
                editable={!addMember.isPending}
              />
              <PrimaryButton
                label={t('common.add')}
                disabled={!newMemberName.trim() || addMember.isPending}
                onPress={async () => {
                  try {
                    await addMember.mutateAsync(newMemberName.trim());
                    setNewMemberName('');
                    setAddingMember(false);
                  } catch (error) {
                    showAlert(t(getAuthErrorMessageKey(error)));
                  }
                }}
              />
            </View>
          </SafeAreaView>
        </ThemedView>
      </Modal>
      <EditMemberModal
        member={editingMember}
        onClose={() => setEditingMember(null)}
        onSave={async (updates) => {
          if (!editingMember) return;
          try {
            await updateMember.mutateAsync({ memberId: editingMember.id, updates });
            setEditingMember(null);
          } catch (error) {
            showAlert(t(getAuthErrorMessageKey(error)));
          }
        }}
      />
    </ThemedView>
  );
}

function EditMemberModal({
  member,
  onClose,
  onSave,
}: {
  member: MemberRow | null;
  onClose: () => void;
  onSave: (updates: { name: string; iban: string | null }) => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(member?.name ?? '');
  const [iban, setIban] = useState(member?.iban ?? '');

  const trimmedIban = iban.trim();
  const ibanError = trimmedIban.length > 0 && !isValidIban(trimmedIban);

  function handleSave() {
    if (ibanError) {
      showAlert(t('people.ibanInvalid'));
      return;
    }
    onSave({ name: name.trim(), iban: trimmedIban || null });
  }

  return (
    <Modal
      visible={member !== null}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
      onShow={() => {
        setName(member?.name ?? '');
        setIban(member?.iban ?? '');
      }}
    >
      <ThemedView style={styles.modalContainer}>
        <SafeAreaView style={styles.safeArea}>
          <SheetHeader title={t('people.editTitle')} onClose={onClose} />
          <ThemedView style={styles.modalForm}>
            <TextField
              label={t('people.nameLabel')}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
            />
            <TextField
              label={t('people.ibanLabel')}
              value={iban}
              onChangeText={setIban}
              placeholder={t('people.ibanPlaceholder')}
              autoCapitalize="characters"
            />
            {ibanError && (
              <ThemedText type="small" themeColor="danger">
                {t('people.ibanInvalid')}
              </ThemedText>
            )}
            <PrimaryButton
              label={t('common.save')}
              icon={{ ios: 'checkmark', android: 'check' }}
              disabled={name.trim().length === 0 || ibanError}
              onPress={handleSave}
            />
          </ThemedView>
        </SafeAreaView>
      </ThemedView>
    </Modal>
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
  listContent: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Platform.OS === 'web' ? BottomTabInset + 36 : Spacing.four,
    gap: Spacing.two,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  memberInfo: { flex: 1, minWidth: 0, gap: Spacing.half },
  memberHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  memberName: {
    flex: 1,
    fontWeight: '600',
  },
  ibanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  householdCard: {
    marginTop: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  householdName: {
    fontWeight: '600',
  },
  rentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
  },
  rentLabel: { flex: 1 },
  leaveButton: {
    marginTop: Spacing.two,
  },
  modalContainer: {
    flex: 1,
  },
  modalForm: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
});
