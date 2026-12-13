'use client';
import Link from 'next/link';
export default function ErrorPage({reset}:{error:Error & {digest?:string};reset:()=>void}){return <section className="card auth-card" role="alert"><h1>Something went wrong</h1><p>We couldn't load this page. Please try again.</p><button className="button" onClick={reset}>Try again</button> <Link href="/">Return home</Link></section>}