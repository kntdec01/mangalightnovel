'use server';
import {createClient} from '@/lib/supabase/server';
import {revalidatePath} from 'next/cache';
export async function sell(items:{product_id:number;quantity:number}[],cash:number,reference:string){
 const sb=await createClient();
 const {data,error}=await sb.rpc('pos_checkout',{p_items:items,p_cash:cash,p_reference:reference});
 if(error) return {error:'Sale failed. Check stock, cash and permissions.'};
 revalidatePath('/admin/pos'); revalidatePath('/shop'); revalidatePath('/admin/analytics');
 return {id:Number(data)};
}
