import {createClient} from '@/lib/supabase/server';
import Link from 'next/link';
import Print from './print';
export const dynamic='force-dynamic';
const money=(n:number)=>Number(n).toLocaleString('en-PH',{style:'currency',currency:'PHP'});
export default async function Receipt({params}:{params:Promise<{id:string}>}){
 const {id}=await params;const sb=await createClient();
 const {data:o}=await sb.from('orders').select('order_number,total,created_at,payment_method,payment_status,order_items(title_snapshot,quantity,unit_price)').eq('id',id).like('order_number','POS-%').maybeSingle();
 if(!o)return <p>Receipt not found. <Link href="/admin/pos">Return to POS</Link></p>;
 return <><style>{'@media print {body * {visibility:hidden} #pos-receipt, #pos-receipt * {visibility:visible} #pos-receipt {position:absolute;left:0;top:0;width:100%;color:black;background:white}}'}</style><section id="pos-receipt" className="panel"><h1>Loxada Books</h1><p>POS sales receipt · not a tax invoice</p><p>{o.order_number}</p><p>{new Date(o.created_at).toLocaleString('en-PH',{timeZone:'Asia/Manila'})}</p><table className="data-table"><tbody>{(o.order_items??[]).map((i,index)=><tr key={index}><td>{i.title_snapshot}</td><td>{i.quantity}</td><td>{money(i.quantity*Number(i.unit_price))}</td></tr>)}</tbody></table><h2>Total {money(o.total)}</h2><p>{o.payment_method} · {o.payment_status}</p></section><Print/> <Link href="/admin/pos">New sale</Link></>;
}
