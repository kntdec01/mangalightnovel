'use server';

import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

export async function advanceOrder(form: FormData) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');

  const id = Number(form.get('id'));
  const next = String(form.get('next'));
  if (!Number.isSafeInteger(id) || !['processing', 'packed', 'shipped', 'delivered', 'cancelled'].includes(next)) {
    redirect('/admin/orders?error=1');
  }

  const { error } = await sb.rpc('advance_order', { p_id: id, p_next: next });
  if (error) redirect('/admin/orders?error=1');

  revalidatePath('/admin/orders');
  revalidatePath('/orders');
  revalidatePath('/shop');
  revalidatePath('/admin/analytics');
  redirect('/admin/orders?message=' + encodeURIComponent(`Order updated to ${next}.`));
}

export async function confirmPayment(form: FormData) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');

  const id = Number(form.get('id'));
  if (!Number.isSafeInteger(id)) redirect('/admin/orders?error=1');

  const { error } = await sb.rpc('confirm_order_payment', { p_id: id });
  if (error) redirect('/admin/orders?error=1');

  revalidatePath('/admin/orders');
  revalidatePath('/orders');
  revalidatePath('/library');
  revalidatePath('/admin/analytics');
  redirect('/admin/orders?message=' + encodeURIComponent('Payment confirmed.'));
}
