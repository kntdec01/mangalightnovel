import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ShoppingBag, Heart, ArrowRight, BookOpen } from 'lucide-react';
import { enforcePublicBrowse } from '@/lib/auth/roles';
import { formatPHP, resolveCoverUrl } from '@/lib/commerce';
import BookCover from '@/components/ui/BookCover';
import { addCart } from '../actions';
import { saveWishlist } from '../../wishlist/actions';

export const dynamic = 'force-dynamic';

export default async function ProductDetails({params}:{params:Promise<{id:string}>}) {
  const {supabase:sb,user,role} = await enforcePublicBrowse();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const {data:p} = await sb.from('products').select('id,title,format,genre,author,publisher,synopsis,cover_path,price,digital_price,stock,manga_series_id').eq('id',id).eq('status','active').maybeSingle();
  if (!p) notFound();
  const print = p.stock > 0 && Number(p.price) > 0;
  const digital = Number(p.digital_price) > 0;
  const canBuy = !!user && role === 'customer';
  const [{data:m},{data:n}] = await Promise.all([
    sb.from('product_chapters').select('chapters(series_id)').eq('product_id',id),
    sb.from('product_novel_chapters').select('novel_chapters(series_id)').eq('product_id',id)
  ]);
  const seriesIds = [...new Set([p.manga_series_id,...(m??[]).map((x:any)=>(Array.isArray(x.chapters)?x.chapters[0]:x.chapters)?.series_id),...(n??[]).map((x:any)=>(Array.isArray(x.novel_chapters)?x.novel_chapters[0]:x.novel_chapters)?.series_id)].filter(Boolean))];
  const {data:series} = seriesIds.length ? await sb.from('manga_series').select('id,title,slug').in('id',seriesIds).eq('publication_status','published') : {data:[]};
  return <>
    <nav className="crumbs"><Link href="/shop">Bookstore</Link> / <strong>{p.title}</strong></nav>
    <section className="series-banner">
      <BookCover title={p.title} coverUrl={resolveCoverUrl(sb,p.cover_path)} kicker={p.format.toUpperCase()} subtitle={p.genre||undefined} size="lg"/>
      <div style={{display:'grid',gap:12,alignContent:'center'}}>
        <p className="eyebrow">{p.format} {p.genre ? ' · '+p.genre : ''}</p>
        <h1>{p.title}</h1>
        {p.author && <p className="muted">By {p.author}</p>}
        {p.publisher && <p className="muted">Publisher: {p.publisher}</p>}
        <p>{p.synopsis || 'No description available yet.'}</p>
        <div><strong>{print ? 'Print: '+formatPHP(Number(p.price)) : 'Print unavailable'}</strong>{print && <p className="muted">{p.stock} in stock</p>}{digital && <p><strong>Digital: {formatPHP(Number(p.digital_price))}</strong></p>}</div>
        {canBuy ? <>
          {(print||digital) ? <form action={addCart} style={{display:'flex',flexWrap:'wrap',gap:10,alignItems:'center'}}>
            <input type="hidden" name="id" value={p.id}/>
            <select name="edition" aria-label="Edition" defaultValue={print?'physical':'digital'}>{print&&<option value="physical">Print</option>}{digital&&<option value="digital">Digital</option>}</select>
            <input name="quantity" type="number" min="1" max={print?Math.min(50,p.stock):1} defaultValue="1" required aria-label="Quantity" style={{width:80}}/>
            <button className="btn btn-soft" type="submit"><ShoppingBag className="ico-sm"/> Add to cart</button>
            <button className="btn" type="submit" name="intent" value="buy-now"><ArrowRight className="ico-sm"/> Buy now</button>
          </form>:<p className="muted">Not currently available for purchase.</p>}
          <form action={saveWishlist}><input type="hidden" name="id" value={p.id}/><button className="btn btn-ghost"><Heart className="ico-sm"/> Add to wishlist</button></form>
        </>:!user?<Link className="btn" href="/login">Log in to purchase</Link>:<p className="muted">Read-only storefront preview.</p>}
        {(series??[]).map(s=><Link key={s.id} className="btn btn-ghost" href={`/series/${s.slug}`}><BookOpen className="ico-sm"/> Preview story · {s.title}</Link>)}
      </div>
    </section>
    <p><Link className="section-link" href="/shop">Back to bookstore</Link></p>
  </>;
}
