'use client'
import Link from '@/components/ShopLink'
export default function ErrorPage({reset}:{error:Error&{digest?:string};reset:()=>void}){return <section className="shri-route-fallback" role="alert"><h1>Something went wrong</h1><p>Please try again or return to the shop.</p><button type="button" onClick={reset}>Try again</button><Link href="/">Back to home</Link></section>}
