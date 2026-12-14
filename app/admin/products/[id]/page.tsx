import Link from 'next/link';
import {notFound,redirect} from 'next/navigation';
import {getAuthContext} from '@/lib/auth/roles';
import {resolveCoverUrl} from '@/lib/commerce';
export const dynamic='force-dynamic';
export default async function ProductPreview({params}:{params:Promise<{id:string}>}){
 const {role,supabase:sb}=await getAuthContext();if(role!=='admin')redirect('/login');
 const id=Number((await params).id);if(!Number.isSafeInteger(id)||id<1)notFound();
 const {data:p}=await sb.from('products').select('*').eq('id',id).maybeSingle();if(!p)notFound();
 const [{data:m},{data:n}]=await Promise.all([sb.from('product_chapters').select('chapter_id,chapters(series_id,chapter_number,title)').eq('product_id',id),sb.from('product_novel_chapters').select('novel_chapter_id,novel_chapters(series_id,chapter_number,title)').eq('product_id',id)]);
 const cover=resolveCoverUrl(sb,p.cover_path);
 return <><Link href="/admin/products">Back to products</Link><section className="panel"><h1>{p.title}</h1>{cover&&<img src={cover} alt="Cover" style={{width:160,maxHeight:240,objectFit:'contain'}}/>}<p>{p.format} · {p.status} · {p.sku}</p><p>Genre: {p.genre} · Author: {p.author} · Publisher: {p.publisher}</p><p>Print: ₱{p.price} · Digital: ₱{p.digital_price} · Stock: {p.stock}</p><p>{p.synopsis}</p><Link className="btn" href={`/admin/products/${id}/edit`}>Edit product</Link>{p.manga_series_id&&<p><Link href={`/admin/series/${p.manga_series_id}`}>Preview linked series and all chapters</Link></p>}</section><section className="panel"><h2>Linked chapters</h2>{(m??[]).map((x:any)=>{const c=Array.isArray(x.chapters)?x.chapters[0]:x.chapters;return c&&<p key={x.chapter_id}><Link href={`/admin/series/${c.series_id}?chapter=${x.chapter_id}`}>Chapter {c.chapter_number} · {c.title}</Link></p>})}{(n??[]).map((x:any)=>{const c=Array.isArray(x.novel_chapters)?x.novel_chapters[0]:x.novel_chapters;return c&&<p key={x.novel_chapter_id}><Link href={`/admin/series/${c.series_id}?chapter=${x.novel_chapter_id}`}>Chapter {c.chapter_number} · {c.title}</Link></p>})}{!m?.length&&!n?.length&&<p>No directly linked chapters.</p>}</section></>;
}