import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import type { ShoppingItemRow as Item } from '@/lib/api/shopping-items';
import { notifyHousehold } from '@/lib/api/notifications';
import { queryKeys } from '@/lib/query-keys';
import { applyShoppingChanges, markChange, type ShoppingChange } from '@/lib/shopping-queue';
import { TERMS_VERSION } from '@/lib/api/safety';
import { supabase } from '@/lib/supabase';

// Fixed IDs let us retry an insert after losing its response. A purchase
// must still match the state the user saw, including the original timestamp.
async function send(change: ShoppingChange) {
  if (change.kind === 'add') {
    const { data, error } = await supabase
      .from('shopping_items')
      .upsert(
        change.rows.map(
          ({ id, name, household_id, category_id, added_by, list_owner_user_id }) => ({
            id,
            name,
            household_id,
            category_id,
            added_by,
            list_owner_user_id,
          }),
        ),
        { onConflict: 'id', ignoreDuplicates: true },
      )
      .select('id');
    if (error) throw error;
    if (data.length)
      void notifyHousehold({ kind: 'item_added', entityId: data[data.length - 1].id });
  } else {
    const { before, after } = change;
    let request = supabase
      .from('shopping_items')
      .update({
        is_purchased: after.is_purchased,
        purchased_at: after.purchased_at,
        purchased_by: after.purchased_by,
      })
      .eq('id', before.id)
      .eq('household_id', before.household_id)
      .eq('is_purchased', before.is_purchased);
    if (before.purchased_at) request = request.eq('purchased_at', before.purchased_at);
    const { data, error } = await request.select('id');
    if (error) throw error;
    if (!data.length) return false;
    if (after.is_purchased) void notifyHousehold({ kind: 'item_purchased', entityId: before.id });
  }
  return true;
}

type State = {
  pending: ShoppingChange[];
  ready: boolean;
  failed: boolean;
  conflict: boolean;
  storageError: boolean;
};
export type ShoppingCache = { householdId: string; member: string; items: Item[] };
export const shoppingCacheKey = (uid: string) => 'shopping-cache:' + TERMS_VERSION + ':' + uid;
function createQueue(
  key: string,
  uid: string,
  offline: boolean,
  onSent: (change: ShoppingChange, success: boolean) => void,
) {
  const listeners = new Set<() => void>();
  let state: State = {
    pending: [],
    ready: false,
    failed: false,
    conflict: false,
    storageError: false,
  };
  let running = false,
    active = false;
  let writes = Promise.resolve();
  const update = (patch: Partial<State>) => {
    state = { ...state, ...patch };
    listeners.forEach((fn) => fn());
  };
  function write(fn: (prev: ShoppingChange[]) => ShoppingChange[]) {
    const next = writes.then(async () => {
      const pending = fn(state.pending);
      await AsyncStorage.setItem(key, JSON.stringify(pending));
      update({ pending, storageError: false });
    });
    writes = next.catch(() => update({ storageError: true }));
    return next;
  }
  async function flush() {
    if (offline || !active || running || !state.ready || !state.pending.length) return;
    running = true;
    try {
      while (active && state.pending.length) {
        const change = state.pending[0];
        const { data } = await supabase.auth.getSession();
        if (!active || data.session?.user.id !== uid) return;
        const success = await send(change);
        if (!active) return;
        onSent(change, success);
        await write((prev) => prev.filter((x) => x !== change));
        update({ failed: false, conflict: state.conflict || !success });
      }
    } catch {
      update({ failed: true });
    } finally {
      running = false;
    }
  }
  async function start() {
    active = true;
    try {
      const raw = await AsyncStorage.getItem(key);
      if (active && !state.ready)
        update({ ready: true, pending: raw ? JSON.parse(raw) : [], storageError: false });
      void flush();
    } catch {
      update({ storageError: true });
    }
  }
  return {
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    snapshot: () => state,
    start,
    stop() {
      active = false;
    },
    flush,
    clearConflict: () => update({ conflict: false }),
    async enqueue(change: ShoppingChange) {
      if (!state.ready || !active) throw Error('queue_not_ready');
      await write((prev) => [...prev, change]);
      void flush();
    },
  };
}

export function useShoppingQueue(
  householdId: string | undefined,
  uid: string | undefined,
  member: string | undefined,
  rows: Item[] | undefined,
  offline = false,
) {
  const client = useQueryClient();
  const queue = useMemo(
    () =>
      createQueue(
        'shopping:v1:' + uid + ':' + householdId,
        uid ?? '',
        offline,
        (change, success) => {
          const queryKey = queryKeys.shoppingItems(householdId);
          if (success)
            client.setQueryData<Item[]>(queryKey, (old) =>
              applyShoppingChanges(old ?? [], [change]),
            );
          void client.invalidateQueries({ queryKey });
        },
      ),
    [client, householdId, uid, offline],
  );
  useEffect(() => {
    if (offline || !uid || !householdId || !member || !rows) return;
    const cache: ShoppingCache = {
      householdId,
      member,
      items: rows.filter(
        (x) => x.household_id === householdId && !x.list_owner_user_id && !x.is_purchased,
      ),
    };
    void AsyncStorage.setItem(shoppingCacheKey(uid), JSON.stringify(cache)).catch(() => {});
  }, [uid, member, rows, householdId, offline]);
  const state = useSyncExternalStore(queue.subscribe, queue.snapshot, queue.snapshot);
  useEffect(() => {
    if (!uid || !householdId || !member) return;
    void queue.start();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void queue.flush();
    });
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void queue.flush();
    }, 15000);
    return () => {
      clearInterval(timer);
      sub.remove();
      queue.stop();
    };
  }, [queue, uid, householdId, member]);
  const items = useMemo(
    () => applyShoppingChanges(rows ?? [], state.pending),
    [rows, state.pending],
  );
  return {
    ...state,
    items,
    clearConflict: queue.clearConflict,
    retry: state.ready ? queue.flush : queue.start,
    mark(item: Item) {
      if (!member) throw Error('missing_member');
      return queue.enqueue(markChange(item, member, new Date().toISOString()));
    },
    add(names: string[], category_id: string | null, list_owner_user_id: string | null) {
      if (!householdId || !member) throw Error('missing_member');
      const created_at = new Date().toISOString();
      return queue.enqueue({
        kind: 'add',
        rows: names.map((name) => ({
          id: randomUUID(),
          household_id: householdId,
          name,
          added_by: member,
          category_id,
          list_owner_user_id,
          created_at,
          is_purchased: false,
          purchased_at: null,
          purchased_by: null,
        })),
      });
    },
  };
}
