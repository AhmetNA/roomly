import type { ShoppingItemRow as Item } from '@/lib/api/shopping-items';

export type ShoppingChange =
  { kind: 'add'; rows: Item[] } | { kind: 'mark'; before: Item; after: Item };

export function applyShoppingChanges(items: Item[], changes: ShoppingChange[]) {
  const byId = new Map(items.map((item) => [item.id, item]));
  for (const change of changes) {
    if (change.kind === 'add') {
      for (const row of change.rows) if (!byId.has(row.id)) byId.set(row.id, row);
    } else {
      const current = byId.get(change.before.id);
      if (current)
        byId.set(current.id, {
          ...current,
          is_purchased: change.after.is_purchased,
          purchased_by: change.after.purchased_by,
          purchased_at: change.after.purchased_at,
        });
    }
  }
  return [...byId.values()].sort(
    (a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id),
  );
}

export function markChange(before: Item, member: string, now: string): ShoppingChange {
  return {
    kind: 'mark',
    before,
    after: {
      ...before,
      is_purchased: !before.is_purchased,
      purchased_at: before.is_purchased ? null : now,
      purchased_by: before.is_purchased ? null : member,
    },
  };
}
