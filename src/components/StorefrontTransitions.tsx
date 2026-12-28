'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'

const privateRoute = (path: string) => /^\/(admin|analytics)(?:\/|$)/.test(path)
const visibleFallback = () => [...document.querySelectorAll('[data-shri-route-fallback]')].some(el => el.getClientRects().length > 0)

/** A persistent overlay across suspense and content swaps. It only reflects
 * actual route work, never delays navigation, and leaves input unobstructed. */
export function StorefrontTransitions() {
  const pathname = usePathname()
  const lastPath = useRef(pathname)
  const pendingRef = useRef(false)
  const [pending, setPending] = useState(false)
  const finishRef = useRef<() => void>(() => {})
  const routeRef = useRef(pathname)
  const revealRef = useRef(false)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let frame = 0
    let animation: Animation | undefined
    let animated: Element | null = null
    let hadFallback = false
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')

    const clear = () => {
      clearTimeout(timer)
      pendingRef.current = false
      setPending(false)
    }
    const start = () => {
      if (privateRoute(location.pathname)) return
      if (!pendingRef.current) {
        pendingRef.current = true
        setPending(true)
      }
      clearTimeout(timer)
      timer = setTimeout(() => { if (!visibleFallback()) clear() }, 15000)
    }
    const finish = () => {
      if (visibleFallback()) return
      if (privateRoute(location.pathname)) {
        clear()
        revealRef.current = false
        return
      }
      if (!revealRef.current) return
      const surface = document.querySelector('main')
      // The pathname can update while an RSC loading boundary is still showing.
      // Reveal the real surface, not the placeholder, at its actual commit.
      clear()
      revealRef.current = false
      if (surface && !motion.matches) {
        if (surface !== animated || animation?.playState !== 'running') {
          animated = surface
          animation?.cancel()
          animation = surface.animate([
            { opacity: .45, transform: 'translateY(12px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'none' })
        }
      }
    }
    const refresh = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (visibleFallback()) {
          hadFallback = true
          if (!pendingRef.current) start()
        } else if (hadFallback) {
          hadFallback = false
          revealRef.current = true
        }
        finish()
      })
    }
    finishRef.current = refresh

    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      if (!(event.target instanceof Element)) return
      const a = event.target.closest('a[href]')
      if (!(a instanceof HTMLAnchorElement) || a.hasAttribute('download') || (a.target && a.target !== '_self')) return
      const next = new URL(a.href, location.href)
      if (next.origin !== location.origin || next.pathname === location.pathname || !['http:', 'https:'].includes(next.protocol) || privateRoute(next.pathname)) return
      queueMicrotask(() => {
        if (next.pathname !== location.pathname && (!event.defaultPrevented || a.hasAttribute('data-shri-link'))) start()
      })
    }
    const back = () => {
      if (location.pathname !== lastPath.current) start()
    }
    const settled = () => {
      if (!visibleFallback() && !revealRef.current) clear()
      refresh()
    }
    const pageshow = () => { clear(); refresh() }
    const pagehide = () => { clear(); animation?.cancel() }

    // Newly visible product cards get an inexpensive one-time reveal, with no
    // SSR hiding or animation for people who prefer reduced motion.
    const seen = new WeakSet<Element>()
    const cardObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        cardObserver.unobserve(entry.target)
        if (motion.matches || privateRoute(location.pathname)) continue
        entry.target.animate([
          { opacity: .7, transform: 'translateY(9px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ], { duration: 360, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'none' })
      }
    }, { threshold: .12 })
    const scan = (root: ParentNode) => {
      for (const card of root.querySelectorAll('.shri-curved-card')) {
        if (!seen.has(card)) { seen.add(card); cardObserver.observe(card) }
      }
    }
    const observer = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue
          if (node.matches('.shri-curved-card') && !seen.has(node)) {
            seen.add(node); cardObserver.observe(node)
          }
          scan(node)
        }
      }
      if (pendingRef.current || revealRef.current || visibleFallback()) refresh()
    })
    observer.observe(document.body, { childList: true, subtree: true })
    scan(document)
    document.addEventListener('click', click, true)
    window.addEventListener('popstate', back)
    window.addEventListener('shri:navigation-pending', start)
    window.addEventListener('shri:navigation-settled', settled)
    window.addEventListener('pageshow', pageshow)
    window.addEventListener('pagehide', pagehide)
    refresh()
    return () => {
      document.removeEventListener('click', click, true)
      window.removeEventListener('popstate', back)
      window.removeEventListener('shri:navigation-pending', start)
      window.removeEventListener('shri:navigation-settled', settled)
      window.removeEventListener('pageshow', pageshow)
      window.removeEventListener('pagehide', pagehide)
      clearTimeout(timer); cancelAnimationFrame(frame); observer.disconnect(); cardObserver.disconnect(); animation?.cancel()
    }
  }, [])

  useEffect(() => {
    lastPath.current = pathname
    if (routeRef.current !== pathname) {
      routeRef.current = pathname
      revealRef.current = true
      finishRef.current()
    }
  }, [pathname])

  return <div className="shri-nav-progress" data-shri-route-pending={pending ? 'true' : 'false'} aria-hidden={!pending}>
    <span className="shri-nav-progress-line" aria-hidden="true"/>
    <span className="shri-nav-progress-badge" role={pending ? 'status' : undefined} aria-live={pending ? 'polite' : undefined}>
      <span className="shri-spinner" aria-hidden="true"/><span>Just a moment<span className="shri-nav-progress-detail">Preparing your fragrance experience</span></span>
    </span>
  </div>
}
