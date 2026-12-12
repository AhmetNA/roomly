import { supabase } from '@/lib/supabase';
import type { Tables } from '@/types/database';

export type ShoppingItemRow = Tables<'shopping_items'>;

export async function fetchShoppingItems(): Promise<ShoppingItemRow[]> {
  const { data, error } = await supabase
    .from('shopping_items')
    .select('*')
    .order('created_at', { ascending: false })
    // A batch insert stamps every row with the same now(), so created_at alone
    // leaves their order up to the planner and it can change between refetches.
    .order('id', { ascending: false });
  if (error) throw error;
  return data;
}

export async function updateShoppingItemRemote(
  id: string,
  name: string,
  categoryId: string | null,
) {
  const { error } = await supabase
    .from('shopping_items')
    .update({ name, category_id: categoryId })
    .eq('id', id);
  if (error) throw error;
}

export async function removeShoppingItemRemote(id: string) {
  const { error } = await supabase.from('shopping_items').delete().eq('id', id);
  if (error) throw error;
}
