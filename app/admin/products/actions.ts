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

export async function editProduct(form: FormData) {
 const {sb}=await requireAdmin();
 const id=Number(form.get('id'));
 const title=String(form.get('title')||'').trim(), format=String(form.get('format')), status=String(form.get('status'));
 const price=Number(form.get('price')), digital_price=Number(form.get('digital_price')), acquisition_cost=Number(form.get('acquisition_cost')), stock=Number(form.get('stock'));
 if(!Number.isSafeInteger(id)||id<1||title.length<2||title.length>160||!['Manga','Light Novel','Merchandise'].includes(format)||!['active','draft','archived'].includes(status)||[price,digital_price,acquisition_cost,stock].some(n=>!Number.isFinite(n)||n<0||n>1000000)||!Number.isInteger(stock))redirect('/admin/products?error=1');
 const {data:old}=await sb.from('products').select('stock,cover_path').eq('id',id).single();
 if(!old)redirect('/admin/products?error=1');
 let cover_path=old.cover_path;
 const file=form.get('cover');
 if(file instanceof File&&file.size){
 const storage=createStorageAdminClient();const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'} as Record<string,string>)[file.type];
 if(!storage||!ext||file.size>1024*1024)redirect('/admin/products?error=1');
 const key='products/'+crypto.randomUUID()+'.'+ext;
 const {error}=await storage.storage.from('loxada-covers').upload(key,new Uint8Array(await file.arrayBuffer()),{contentType:file.type});
 if(error)redirect('/admin/products?error=1');cover_path=key;
 }
 const {error}=await sb.rpc('admin_edit_product',{p_id:id,p_expected_stock:Number(form.get('expected_stock')),p_fields:{title,format,status,price,digital_price,acquisition_cost,stock,cover_path,genre:String(form.get('genre')||'').slice(0,100),author:String(form.get('author')||'').slice(0,160),publisher:String(form.get('publisher')||'').slice(0,160),synopsis:String(form.get('synopsis')||'').slice(0,5000)}});
 if(error)redirect('/admin/products?error=1');
 revalidatePath('/admin/products');revalidatePath('/shop');revalidatePath('/admin/pos');redirect('/admin/products?message=Product+updated');
}
export async function deleteProduct(form:FormData){
 const {sb}=await requireAdmin();const id=Number(form.get('id'));
 if(!Number.isSafeInteger(id)||id<1||form.get('confirm')!=='yes')redirect('/admin/products?error=1');
 const {data,error}=await sb.rpc('admin_remove_product',{p_id:id});
 if(error)redirect('/admin/products?error='+encodeURIComponent(error.message));
 revalidatePath('/admin/products');revalidatePath('/shop');revalidatePath('/admin/pos');redirect('/admin/products?message='+encodeURIComponent(data==='deleted'?'Product deleted.':'Product archived. Delete again to permanently remove it.'));
}
