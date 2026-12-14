import Link from 'next/link';
import {notFound,redirect} from 'next/navigation';
import {getAuthContext} from '@/lib/auth/roles';
import {editManga,editMangaChapter} from '../../actions';
export const dynamic='force-dynamic';
export default async function Manage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;const {supabase:sb,user,role,profile}=await getAuthContext();if(!user||role!=='author'||profile?.status!=='active')redirect('/creator');
 const {data:s}=await sb.from('manga_series').select('*').eq('id',id).eq('creator_id',user.id).eq('series_type','manga').single();if(!s)notFound();
 const {data:chapters}=await sb.from('chapters').select('id,title,chapter_number,status').eq('series_id',s.id).order('chapter_number');
 return <section className="panel"><Link href="/creator">Back to studio</Link><h1>Manage {s.title}</h1><form action={editManga} className="auth-form"><input type="hidden" name="id" value={s.id}/><label>Title<input name="title" defaultValue={s.title} required/></label><label>Genre<input name="genre" defaultValue={s.genre??''}/></label><label>Synopsis<textarea name="synopsis" defaultValue={s.synopsis??''}/></label><label>Replace cover<input type="file" name="cover" accept="image/jpeg,image/png,image/webp"/></label><button className="btn">Save manga</button></form><h2>Chapters</h2>{(chapters??[]).map(c=><form key={c.id} action={editMangaChapter} className="auth-form"><input type="hidden" name="id" value={c.id}/><input type="hidden" name="series_id" value={s.id}/><label>Chapter number<input type="number" name="chapter_number" step="0.1" min="0" defaultValue={c.chapter_number}/></label><label>Title<input name="title" defaultValue={c.title??''}/></label><p>{c.status}</p><button className="btn">Save chapter</button></form>)}<Link href={'/creator?tab=upload&series='+s.id}>Add chapter</Link></section>
}
