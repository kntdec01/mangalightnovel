import {createClient} from '@/lib/supabase/server';
import Link from 'next/link';
export const dynamic='force-dynamic';
export default async function Sales(){
 const sb=await createClient();const totals=[{name:'Online',count:0,total:0},{name:'POS',count:0,total:0}];let failed=false;
 for(let start=0;;start+=500){const {data,error}=await sb.from('orders').select('id,order_number,total').eq('payment_status','paid').neq('order_status','cancelled').order('id').range(start,start+499);if(error){failed=true;break;}for(const o of data??[]){const t=totals[o.order_number.startsWith('POS-')?1:0];t.count++;t.total+=Number(o.total);}if(!data||data.length<500)break;}
 const max=Math.max(1,...totals.map(t=>t.total));const money=(n:number)=>n.toLocaleString('en-PH',{style:'currency',currency:'PHP'});
 return <><h1>Sales by channel</h1><p>All-time paid, non-cancelled orders · includes demo transactions</p>{failed?<p className="alert">Report unavailable.</p>:<div className="panel-grid-2">{totals.map(t=><section className="panel" key={t.name}><h2>{t.name}</h2><h3>{money(t.total)}</h3><p>{t.count} paid orders</p><progress value={t.total} max={max} style={{width:'100%'}}/></section>)}</div>}<Link href="/admin/pos">Open POS</Link> · <Link href="/admin/analytics">Full analytics</Link></>;
}
