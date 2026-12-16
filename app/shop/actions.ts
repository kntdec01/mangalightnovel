'use server';

import { enforceReaderRole } from '@/lib/auth/roles';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

export async function addCart(form: FormData) {
  const { supabase: sb, user } = await enforceReaderRole({ requireAuth: true });
  if (!user) redirect('/login');

  const id = Number(form.get('id'));
  const quantity = Number(form.get('quantity'));
  const edition = String(form.get('edition') ?? 'physical') === 'digital' ? 'digital' : 'physical';

  if (!Number.isSafeInteger(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    redirect('/shop?error=quantity');
  }

  const { data: p } = await sb
    .from('products')
    .select('id,stock,digital_price')
    .eq('id', id)
    .eq('status', 'active')
    .maybeSingle();

  if (!p) redirect('/shop?error=stock');
  if (edition === 'digital' && Number(p.digital_price) <= 0) redirect('/shop?error=edition');
  if (edition === 'physical' && p.stock < quantity) redirect('/shop?error=stock');

  const { data: old } = await sb
    .from('cart_items')
    .select('id,quantity')
    .eq('user_id', user.id)
    .eq('product_id', id)
    .eq('edition', edition)
    .maybeSingle();

  const total = (old?.quantity ?? 0) + quantity;
  if (total > 50 || (edition === 'physical' && total > p.stock)) {
    redirect('/cart?error=stock');
  }

  const result = old
    ? await sb.from('cart_items').update({ quantity: total }).eq('id', old.id).eq('user_id', user.id)
    : await sb.from('cart_items').insert({ user_id: user.id, product_id: id, edition, quantity });

  if (result.error) redirect('/cart?error=save');
  revalidatePath('/cart');
  redirect(form.get('intent') === 'buy-now' ? '/checkout' : '/cart');
}

export async function changeCart(form: FormData) {
  const { supabase: sb, user } = await enforceReaderRole({ requireAuth: true });
  if (!user) redirect('/login');

  const id = Number(form.get('id'));
  const quantity = Number(form.get('quantity'));
  if (!Number.isSafeInteger(id) || !Number.isInteger(quantity) || quantity < 0 || quantity > 50) {
    redirect('/cart?error=quantity');
  }

  if (quantity > 0) {
    const { data: line, error: lineError } = await sb
      .from('cart_items')
      .select('product_id,edition')
      .eq('id', id)
      .eq('user_id', user.id)
      .maybeSingle();
    if (lineError || !line) redirect('/cart?error=save');

    const { data: product } = await sb
      .from('products')
      .select('stock')
      .eq('id', line.product_id)
      .eq('status', 'active')
      .maybeSingle();
    if (!product || (line.edition === 'physical' && quantity > product.stock)) {
      redirect('/cart?error=stock');
    }
  }

  const result = quantity === 0
    ? await sb.from('cart_items').delete().eq('id', id).eq('user_id', user.id)
    : await sb.from('cart_items').update({ quantity }).eq('id', id).eq('user_id', user.id);
  if (result.error) redirect('/cart?error=save');
  revalidatePath('/cart');
  revalidatePath('/checkout');
}
