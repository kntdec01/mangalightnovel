import Link from 'next/link';
import {redirect} from 'next/navigation';
import {enforceReaderRole} from '@/lib/auth/roles';
import {formatPHP} from '@/lib/commerce';
import {removeWishlist} from './actions';
export const dynamic='force-dynamic';
export default async function Wishlist({searchParams}:{searchParams:Promise<{error?:string}>}){const {supabase,user}=await enforceReaderRole({requireAuth:true});if(!user)redirect('/login');const p=await searchParams;const {data,error}=await supabase.from('wishlist_items').select('product_id,products(title,price,stock)').eq('user_id',user.id).order('created_at',{ascending:false});return <section className="panel"><h1>My wishlist</h1><p>Save books and merchandise for later.</p><Link className="btn" href="/shop">Browse bookstore</Link>{(error||p.error)&&<p className="alert">Unable to complete wishlist request.</p>}{!data?.length&&<p>No saved products yet.</p>}{data?.map((r:any)=>{const product=Array.isArray(r.products)?r.products[0]:r.products;return <div className="order-line" key={r.product_id}><span>{product?.title||'Unavailable product'} {product&&formatPHP(Number(product.price))}</span><Link href={'/shop#product-'+r.product_id}>View</Link><form action={removeWishlist}><input type="hidden" name="id" value={r.product_id}/><button className="btn btn-sm btn-ghost">Remove</button></form></div>})}</section>}
