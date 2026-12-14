'use server';
import {enforceReaderRole} from '@/lib/auth/roles';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
export async function saveWishlist(form:FormData){const {supabase,user}=await enforceReaderRole({requireAuth:true});if(!user)redirect('/login');const id=Number(form.get('id'));if(!Number.isSafeInteger(id)||id<1)redirect('/wishlist?error=1');const {error}=await supabase.from('wishlist_items').insert({user_id:user.id,product_id:id});revalidatePath('/wishlist');redirect(error&&error.code!=='23505'?'/wishlist?error=1':'/wishlist');}
export async function removeWishlist(form:FormData){const {supabase,user}=await enforceReaderRole({requireAuth:true});if(!user)redirect('/login');const id=Number(form.get('id'));if(!Number.isSafeInteger(id)||id<1)redirect('/wishlist?error=1');const {error}=await supabase.from('wishlist_items').delete().eq('user_id',user.id).eq('product_id',id);revalidatePath('/wishlist');redirect(error?'/wishlist?error=1':'/wishlist');}
