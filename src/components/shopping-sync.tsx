import { createContext, useContext, type ReactNode } from 'react';
import { useMembersQuery } from '@/hooks/use-household';
import { useShoppingQueue } from '@/hooks/use-shopping-queue';
import { useShoppingItemsQuery, useShoppingItemsRealtime } from '@/hooks/use-shopping-items';

const Context = createContext<ReturnType<typeof useShoppingQueue> | null>(null);

// Mount after the account and household checks. Pending changes must sync
// on reconnect even if the user stays on the expenses tab.
export function ShoppingSync({
  householdId,
  uid,
  children,
}: {
  householdId: string;
  uid: string;
  children: ReactNode;
}) {
  const members = useMembersQuery(householdId);
  const items = useShoppingItemsQuery(householdId);
  useShoppingItemsRealtime(householdId);
  const member = members.data?.find((m) => m.user_id === uid)?.id;
  const queue = useShoppingQueue(householdId, uid, member, items.data);
  return <Context.Provider value={queue}>{children}</Context.Provider>;
}
export function useShoppingSync() {
  const queue = useContext(Context);
  if (!queue) throw new Error('Missing ShoppingSync provider');
  return queue;
}
