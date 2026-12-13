'use server';

import { createClient } from '@/lib/supabase/server';
import { createStorageAdminClient } from '@/lib/supabase/admin';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 70);

async function requireAdmin() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');
  const { data: p } = await sb.from('profiles').select('role,status').eq('id', user.id).maybeSingle();
  if (p?.role !== 'admin' || p.status !== 'active') redirect('/');
  return { sb, user };
}

export async function createProduct(form: FormData) {
  const { sb, user } = await requireAdmin();

  const title = String(form.get('title') ?? '').trim();
  const format = String(form.get('format') ?? 'Manga');
  const genre = String(form.get('genre') ?? '').trim();
  const price = Number(form.get('price'));
  const digitalPrice = Number(form.get('digital_price') || 0);
  const acquisitionCost = Number(form.get('acquisition_cost') || 0);
  const stock = Number(form.get('stock'));
  const status = String(form.get('status') ?? 'active');

  if (
    title.length < 2 ||
    !['Manga', 'Light Novel', 'Merchandise'].includes(format) ||
    !Number.isFinite(price) || price < 0 || price > 1000000 ||
    !Number.isFinite(digitalPrice) || digitalPrice < 0 || digitalPrice > 1000000 ||
    !Number.isFinite(acquisitionCost) || acquisitionCost < 0 || acquisitionCost > 1000000 ||
    !Number.isInteger(stock) || stock < 0 || stock > 1000000 ||
    !['draft', 'active', 'archived'].includes(status)
  ) {
    redirect('/admin/products?error=1');
  }

  let coverPath: string | null = null;
  const coverFile = form.get('cover');
  if (coverFile instanceof File && coverFile.size > 0) {
    const adminStorage = createStorageAdminClient();
    if (adminStorage && coverFile.size <= 12 * 1024 * 1024) {
      const ext = (coverFile.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const path = `products/${crypto.randomUUID()}.${ext}`;
      const buffer = new Uint8Array(await coverFile.arrayBuffer());
      const { error: uploadError } = await adminStorage.storage
        .from('loxada-covers')
        .upload(path, buffer, { contentType: coverFile.type || 'image/jpeg', upsert: false });
      if (!uploadError) coverPath = path;
    }
  }

  const baseSlug = slugify(title);
  const slug = baseSlug ? `${baseSlug}-${crypto.randomUUID().slice(0, 6)}` : crypto.randomUUID();
  const sku = `LXD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

  const { data: created, error } = await sb
    .from('products')
    .insert({
      sku,
      title,
      slug,
      format,
      genre: genre || null,
      cover_path: coverPath,
      price,
      digital_price: digitalPrice,
      acquisition_cost: acquisitionCost,
      stock,
      status,
    })
    .select('id')
    .single();

  if (error || !created) redirect('/admin/products?error=1');

  if (stock > 0) {
    await sb.from('inventory_movements').insert({
      product_id: created.id,
      movement_type: 'opening',
      quantity_change: stock,
      unit_cost: acquisitionCost,
      reference: sku,
      note: 'Initial product inventory',
      created_by: user.id,
    });
  }

  revalidatePath('/admin/products');
  revalidatePath('/shop');
  revalidatePath('/');
  redirect('/admin/products?message=' + encodeURIComponent('Product created.'));
}

export async function updateProduct(form: FormData) {
  const { sb } = await requireAdmin();

  const id = Number(form.get('id'));
  const price = Number(form.get('price'));
  const digitalPrice = Number(form.get('digital_price') || 0);
  const stock = Number(form.get('stock'));
  const status = String(form.get('status'));

  if (
    !Number.isSafeInteger(id) ||
    !Number.isFinite(price) || price < 0 || price > 1000000 ||
    !Number.isFinite(digitalPrice) || digitalPrice < 0 || digitalPrice > 1000000 ||
    !Number.isInteger(stock) || stock < 0 || stock > 1000000 ||
    !['draft', 'active', 'archived'].includes(status)
  ) {
    redirect('/admin/products?error=1');
  }

  const { error } = await sb
    .from('products')
    .update({ price, digital_price: digitalPrice, stock, status, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id')
    .single();
  if (error) redirect('/admin/products?error=1');

  revalidatePath('/admin/products');
  revalidatePath('/shop');
  revalidatePath('/');
  redirect('/admin/products?message=' + encodeURIComponent('Product saved.'));
}
