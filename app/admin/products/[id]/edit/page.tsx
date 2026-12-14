import Link from 'next/link';
import {notFound} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {resolveCoverUrl} from '@/lib/commerce';
import {editProduct} from '../../actions';
export const dynamic='force-dynamic';
export default async function Edit({params}:{params:Promise<{id:string}>}){
 const {id}=await params;const sb=await createClient();const {data:p}=await sb.from('products').select('*').eq('id',id).single();if(!p)notFound();
 const cover=resolveCoverUrl(sb,p.cover_path);
 return <section className="panel"><Link href="/admin/products">Back to products</Link><h1>Edit product</h1>{cover&&<img src={cover} alt={p.title} style={{maxWidth:120}}/>}<form action={editProduct} className="auth-form"><input type="hidden" name="id" value={p.id}/><input type="hidden" name="expected_stock" value={p.stock}/><div className="panel-grid-2">{['title','genre','author','publisher'].map(k=><label key={k}>{k}<input name={k} defaultValue={p[k]??''} required={k==='title'}/></label>)}<label>Format<select name="format" defaultValue={p.format}>{['Manga','Light Novel','Merchandise'].map(x=><option key={x}>{x}</option>)}</select></label><label>Status<select name="status" defaultValue={p.status}>{['active','draft','archived'].map(x=><option key={x}>{x}</option>)}</select></label>{['price','digital_price','acquisition_cost','stock'].map(k=><label key={k}>{k.replaceAll('_',' ')}<input type="number" min="0" step={k==='stock'?'1':'0.01'} name={k} defaultValue={p[k]??0} required/></label>)}</div><label>Synopsis<textarea name="synopsis" defaultValue={p.synopsis??''}/></label><label>Replace cover (up to 1 MB)<input type="file" name="cover" accept="image/jpeg,image/png,image/webp"/></label><button className="btn">Save changes</button></form></section>
}
