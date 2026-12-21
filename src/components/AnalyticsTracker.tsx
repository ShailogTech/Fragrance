'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { getOrCreateAnalyticsIds, trackAnalyticsEvent } from '@/lib/analytics-client'

/**
 * Non-blocking global storefront tracker for session starts, page views, and session duration.
 * Automatically skips /admin, /analytics, localhost, and admin sessions.
 */
export function AnalyticsTracker() {
  const pathname = usePathname() || '/'
  const sessionStartMsRef = useRef<number>(0)
  const lastTrackedPathRef = useRef<string>('')

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (sessionStartMsRef.current === 0) {
      sessionStartMsRef.current = Date.now()
    }
    const { isNewSession } = getOrCreateAnalyticsIds()
    if (isNewSession) {
      trackAnalyticsEvent({ type: 'session_start', path: pathname })
    }
    if (lastTrackedPathRef.current !== pathname) {
      lastTrackedPathRef.current = pathname
      trackAnalyticsEvent({ type: 'page_view', path: pathname })
    }
  }, [pathname])

  useEffect(() => {
    if (typeof window === 'undefined') return
    let ended = false
    const sendEnd = () => {
      if (ended || sessionStartMsRef.current === 0) return
      ended = true
      const durationMs = Math.max(0, Date.now() - sessionStartMsRef.current)
      trackAnalyticsEvent({
        type: 'session_end',
        path: lastTrackedPathRef.current || window.location.pathname || '/',
        durationMs,
      })
    }
    const onVis = () => {
      if (document.visibilityState === 'hidden') sendEnd()
    }
    window.addEventListener('pagehide', sendEnd)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('pagehide', sendEnd)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  return null
}
