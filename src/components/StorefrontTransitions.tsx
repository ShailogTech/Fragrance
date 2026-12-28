'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'

/** One non-blocking transition indicator for all customer routes. No minimum
 * spinner duration: cached navigation is instant and slow navigation gives
 * feedback immediately. Native links, history and Next link events are covered. */
export function StorefrontTransitions() {
  const pathname=usePathname()
  const lastPath=useRef(pathname)
  const timer=useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [pending,setPending]=useState(false)
  const clear=()=> { clearTimeout(timer.current);setPending(false) }
  useEffect(()=>{
    const start=()=>{
      if(location.pathname.startsWith('/admin')||location.pathname.startsWith('/analytics'))return
      clearTimeout(timer.current);setPending(true)
      // Safety fallback for cancelled navigations; a genuine route-level
      // loading boundary still shows its own state until content is ready.
      timer.current=setTimeout(()=>setPending(false),15000)
    }
    const click=(event:MouseEvent)=>{
      if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
      if(!(event.target instanceof Element))return
      const a=event.target.closest('a[href]');if(!(a instanceof HTMLAnchorElement)||a.download||a.hasAttribute('download')||(a.target&&a.target!=='_self'))return
      const next=new URL(a.href,location.href)
      if(next.origin!==location.origin||next.pathname===location.pathname||!['http:','https:'].includes(next.protocol))return
      queueMicrotask(()=>{if(!event.defaultPrevented||a.hasAttribute('data-shri-link')) start()})
    }
    const back=()=>{if(location.pathname!==lastPath.current)start()}
    const settled=()=>clear()
    document.addEventListener('click',click,true);window.addEventListener('popstate',back)
    window.addEventListener('shri:navigation-pending',start);window.addEventListener('shri:navigation-settled',settled)
    window.addEventListener('pageshow',settled);window.addEventListener('pagehide',settled)
    return()=>{document.removeEventListener('click',click,true);window.removeEventListener('popstate',back);window.removeEventListener('shri:navigation-pending',start);window.removeEventListener('shri:navigation-settled',settled);window.removeEventListener('pageshow',settled);window.removeEventListener('pagehide',settled);clearTimeout(timer.current)}
  },[])
  useEffect(()=>{
    lastPath.current=pathname
    const frame=requestAnimationFrame(()=>clear())
    if(pathname?.startsWith('/admin')||pathname?.startsWith('/analytics')||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return()=>cancelAnimationFrame(frame)
    let animated:Element|null=null, animation:Animation|undefined
    const reveal=()=>{
      const surface=document.querySelector('main')
      if(!surface||surface===animated)return
      animated=surface;animation?.cancel()
      animation=surface.animate([{opacity:.72,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:240,easing:'cubic-bezier(.22,1,.36,1)',fill:'none'})
    }
    const observer=new MutationObserver(reveal);observer.observe(document.body,{childList:true,subtree:true})
    const raf=requestAnimationFrame(reveal)
    return()=>{cancelAnimationFrame(frame);cancelAnimationFrame(raf);observer.disconnect();animation?.cancel()}
  },[pathname])
  if(!pending)return null
  return <div className="shri-nav-progress" role="status" aria-live="polite" data-shri-route-pending="true">
    <span className="shri-nav-progress-line" aria-hidden="true"/>
    <span className="shri-nav-progress-badge"><span className="shri-spinner" aria-hidden="true"/> Loading page…</span>
  </div>
}
