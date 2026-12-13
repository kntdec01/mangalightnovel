'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

const ALLOWED_METHODS = ['GCash', 'Maya', 'Card', 'COD'] as const;

export async function checkout(form: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const recipient = String(form.get('recipient') ?? '').trim();
  const phone = String(form.get('phone') ?? '').trim();
  const address = String(form.get('address') ?? '').trim();
  const method = String(form.get('method') ?? '');

  if (recipient.length < 2 || recipient.length > 100 || !/^[+()\d\s-]{7,30}$/.test(phone) || address.length < 10 || address.length > 500) {
    redirect('/checkout?error=details');
  }
  if (!ALLOWED_METHODS.includes(method as (typeof ALLOWED_METHODS)[number])) {
    redirect('/checkout?error=method');
  }
  if (method === 'COD') {
    const { data: cartItems, error: cartError } = await supabase
      .from('cart_items')
      .select('edition')
      .eq('user_id', user.id);
    if (cartError || !cartItems?.length || cartItems.some((item) => item.edition !== 'physical')) {
      redirect('/checkout?error=method');
    }
  }

  const { error } = await supabase.rpc('checkout_order', {
    p_recipient: recipient,
    p_phone: phone,
    p_address: address,
    p_method: method,
  });
  if (error) {
    console.error('Checkout failed.', error.code);
    redirect('/checkout?error=order');
  }

  revalidatePath('/cart');
  revalidatePath('/shop');
  revalidatePath('/orders');
  redirect(method === 'COD' ? '/orders?placed=cod' : '/orders?placed=online');
}
