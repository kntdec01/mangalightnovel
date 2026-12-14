import Link from 'next/link';
import {notFound,redirect} from 'next/navigation';
import {enforceReaderRole} from '@/lib/auth/roles';
import {formatPHP} from '@/lib/commerce';
import Print from './print';
export const dynamic='force-dynamic';
export default async function Receipt({params}:{params:Promise<{id:string}>}){
const {id}=await params;const {supabase,user}=await enforceReaderRole({requireAuth:true});if(!user)redirect('/login');
const {data:o}=await supabase.from('orders').select('order_number,total,payment_method,payment_status,created_at,order_items(title_snapshot,quantity,unit_price,edition)').eq('id',id).eq('user_id',user.id).eq('payment_status','paid').maybeSingle();if(!o)notFound();
return <section className="panel" id="purchase-receipt"><style>{'@media print {body * {visibility:hidden} #purchase-receipt,#purchase-receipt * {visibility:visible} #purchase-receipt {position:absolute;inset:0;width:100%;} .no-print,.no-print * {display:none!important}}'}</style><p className="eyebrow">LOXADA BOOKS</p><h1>Purchase receipt</h1><p>{o.order_number} · {new Date(o.created_at).toLocaleString('en-PH',{timeZone:'Asia/Manila'})}</p><p>Payment: {o.payment_method} · Paid</p>{o.order_items?.map((i:any,n:number)=><div className="order-line" key={n}><span>{i.title_snapshot} ({i.edition}) × {i.quantity}</span><strong>{formatPHP(Number(i.unit_price)*i.quantity)}</strong></div>)}<h2>Total: {formatPHP(Number(o.total))}</h2><p>Purchase record only; not a tax invoice. Demo payments do not represent actual funds.</p><div className="no-print"><Print/> <Link href="/orders">Back to purchases</Link></div></section>;}
