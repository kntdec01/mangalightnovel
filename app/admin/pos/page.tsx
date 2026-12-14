import {createClient} from '@/lib/supabase/server';
import Terminal from './terminal';
export const dynamic='force-dynamic';
export default async function POS(){
 const sb=await createClient();
 const {data,error}=await sb.from('products').select('id,title,sku,price,stock').eq('status','active').order('title');
 return <><h1>Point of sale</h1><p>Cash register · physical products</p>{error?<p className="alert">Catalog unavailable.</p>:<Terminal products={(data??[]).map(p=>({...p,price:Number(p.price)}))}/>}</>;
}
