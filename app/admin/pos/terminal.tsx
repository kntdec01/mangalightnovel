'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {sell} from './actions';
type Product={id:number;title:string;sku:string;price:number;stock:number};
const money=(n:number)=>n.toLocaleString('en-PH',{style:'currency',currency:'PHP'});
export default function Terminal({products}:{products:Product[]}){
 const [q,Q]=useState(''),[cart,C]=useState<Record<number,number>>({}),[cash,K]=useState(''),[busy,B]=useState(false),[error,E]=useState(''),[ref,R]=useState('');
 const router=useRouter();
 const rows=products.filter(p=>cart[p.id]>0);
 const total=rows.reduce((s,p)=>s+p.price*cart[p.id],0);
 function qty(p:Product,n:number){C(old=>({...old,[p.id]:Math.max(0,Math.min(p.stock,50,n))}));R('');}
 async function pay(){if(busy)return;B(true);E('');const key=ref||crypto.randomUUID();R(key);try{const r=await sell(rows.map(p=>({product_id:p.id,quantity:cart[p.id]})),Number(cash),key);if(r.id)router.push('/admin/pos/receipt/'+r.id);else E(r.error||'Sale failed');}catch{E('Connection interrupted. Retry the same sale.');}finally{B(false);}}
 return <div className="panel-grid-2"><section className="panel"><h2>Products</h2><input placeholder="Search title or SKU" value={q} onChange={e=>Q(e.target.value)}/><div className="table-wrap"><table className="data-table"><tbody>{products.filter(p=>(p.title+' '+p.sku).toLowerCase().includes(q.toLowerCase())).map(p=><tr key={p.id}><td>{p.title}<small> · {p.stock} left</small></td><td>{money(p.price)}</td><td><button className="btn btn-sm" disabled={busy||p.stock<=(cart[p.id]||0)} onClick={()=>qty(p,(cart[p.id]||0)+1)}>Add</button></td></tr>)}</tbody></table></div></section><section className="panel"><h2>Current sale</h2>{rows.map(p=><p key={p.id}>{p.title} <button disabled={busy} onClick={()=>qty(p,cart[p.id]-1)}>−</button> {cart[p.id]} <button disabled={busy} onClick={()=>qty(p,cart[p.id]+1)}>+</button> · {money(p.price*cart[p.id])}</p>)}<h2>Total {money(total)}</h2><label>Cash received<input type="number" min="0" step=".01" value={cash} disabled={busy} onChange={e=>K(e.target.value)}/></label><p>Change: {money(Math.max(0,Number(cash)-total))}</p>{error&&<p className="alert">{error}</p>}<button className="btn" disabled={busy||total<=0||Number(cash)<total} onClick={pay}>{busy?'Processing…':'Complete cash sale'}</button></section></div>;
}
