import Link from 'next/link';
import {notFound,redirect} from 'next/navigation';
import {getAuthContext} from '@/lib/auth/roles';
import {createStorageAdminClient} from '@/lib/supabase/admin';
import {resolveCoverUrl} from '@/lib/commerce';
export const dynamic='force-dynamic';
export default async function Preview({params,searchParams}:{params:Promise<{id:string}>,searchParams:Promise<{chapter?:string}>}){
 const {role,supabase:sb}=await getAuthContext();if(role!=='admin')redirect('/login');
 const id=Number((await params).id);if(!Number.isSafeInteger(id)||id<1)notFound();
 const {data:s}=await sb.from('manga_series').select('*').eq('id',id).maybeSingle();if(!s)notFound();
 const novel=s.series_type==='light_novel';
 const [{data:chapters,error},{data:products},{data:creator}]=await Promise.all([sb.from(novel?'novel_chapters':'chapters').select('*').eq('series_id',id).order('chapter_number'),sb.from('products').select('id,title,status').eq('manga_series_id',id),sb.from('profiles').select('display_name').eq('id',s.creator_id).maybeSingle()]);
 const chapterId=Number((await searchParams).chapter);const selected=chapters?.find(c=>c.id===chapterId);
 const cover=resolveCoverUrl(sb,s.cover_path);
 const chapterIds=(chapters??[]).map(c=>c.id);
 const {data:links}=chapterIds.length?await sb.from(novel?'product_novel_chapters':'product_chapters').select('product_id').in(novel?'novel_chapter_id':'chapter_id',chapterIds):{data:[]};
 const productIds=[...new Set((links??[]).map(l=>l.product_id))];
 const {data:legacy}=productIds.length?await sb.from('products').select('id,title,status').in('id',productIds):{data:[]};
 const related=[...new Map([...(products??[]),...(legacy??[])].map(p=>[p.id,p])).values()];
 const pages=selected&&!novel?await sb.from('chapter_pages').select('id,page_number,image_path').eq('chapter_id',selected.id).order('page_number'):null;
 const signer=createStorageAdminClient()??sb;
 const images=await Promise.all((pages?.data??[]).map(async p=>{
   let path=String(p.image_path);
   if(path.startsWith('loxada-pages/')) path=path.slice('loxada-pages/'.length);
   while(path.startsWith('/')) path=path.slice(1);
   const {data}=await signer.storage.from('loxada-pages').createSignedUrl(path,900);
   return {number:p.page_number,url:data?.signedUrl};
 }));
 return <><Link href="/admin/series">Back to series review</Link><section className="panel"><h1>{s.title}</h1>{cover&&<img src={cover} alt="Cover" style={{width:160,maxHeight:240,objectFit:'contain'}}/>}<p>{s.series_type} · {s.publication_status} · {s.genre}</p><p>Creator: {creator?.display_name??'Unknown'}</p><p>{s.synopsis}</p><p>Review note: {s.review_note??'None'}</p>{related.map(p=><p key={p.id}><Link href={`/admin/products/${p.id}`}>{p.title} · {p.status}</Link></p>)}</section><section className="panel"><h2>Chapters ({chapters?.length??0})</h2>{error&&<p className="alert">{error.message}</p>}<table className="data-table"><thead><tr><th>Chapter</th><th>Status</th><th>Access</th></tr></thead><tbody>{chapters?.map(c=><tr key={c.id}><td><Link href={`/admin/series/${id}?chapter=${c.id}`}>Chapter {c.chapter_number} · {c.title}</Link></td><td>{c.status}</td><td>{c.access_type}</td></tr>)}</tbody></table></section>{selected&&<section className="panel"><h2>Chapter {selected.chapter_number} preview</h2>{novel?<div style={{whiteSpace:'pre-wrap'}}>{selected.content}</div>:<><p>{images.length} pages</p>{pages?.error&&<p className="alert">{pages.error.message}</p>}{images.map(p=><figure key={p.number}><figcaption>Page {p.number}</figcaption>{p.url?<img loading="lazy" src={p.url} alt={`Page ${p.number}`} style={{width:'100%',maxWidth:850}}/>:<p>Image unavailable</p>}</figure>)}</>}</section>}</>;
}