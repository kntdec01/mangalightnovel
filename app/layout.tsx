import type {Metadata} from 'next';
import Link from 'next/link';
import Header from '@/components/navigation/Header';
import './globals.css';
import {createClient} from '@/lib/supabase/server';
export const metadata:Metadata={title:'Loxada Books | Manga & Light Novels',description:'Read, discover, and collect manga and light novels.'};
export default async function RootLayout({children}:Readonly<{children:React.ReactNode}>){
 const sb=await createClient();const {data:{user}}=await sb.auth.getUser();
 const {data:profile}=user?await sb.from('profiles').select('display_name,role,status').eq('id',user.id).maybeSingle():{data:null};
 const {data:cart}=user?await sb.from('cart_items').select('quantity').eq('user_id',user.id):{data:null};
 const account=user?{name:profile?.display_name||user.email||'Reader',email:user.email||'',role:profile?.status==='active'?profile.role:'customer'}:null;
 return <html lang="en"><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@500;600;700&display=swap"/></head><body><a className="skip-link" href="#main-content">Skip to content</a><Header account={account} count={(cart??[]).reduce((n,c)=>n+Number(c.quantity),0)}/><main className="editorial-content" id="main-content">{children}</main><footer className="editorial-footer"><div><strong>Loxada Books</strong><p>Stories worth discovering.</p></div><div><strong>Shop</strong><Link href="/manga">Manga</Link><Link href="/light-novels">Light novels</Link><Link href="/shop">Bookstore</Link></div><div><strong>Create</strong><Link href="/creator">Publishing</Link></div><div><strong>Account</strong><Link href="/library">My library</Link><Link href="/orders">Orders</Link></div><small>© {new Date().getFullYear()} Loxada Books</small></footer></body></html>
}
