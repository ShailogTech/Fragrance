'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { ArrowDown } from 'lucide-react'

const BYPASSED_PREFIXES = ['/admin', '/invoice']

export default function IncenseBoxIntro() {
  const pathname = usePathname()
  const isBypassedRoute = BYPASSED_PREFIXES.some((prefix) => pathname?.startsWith(prefix))

  const [percent, setPercent] = useState(0)
  const [isDone, setIsDone] = useState(false)

  const trackRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const doneRef = useRef(false)
  const rafRef = useRef<number | null>(null)
  const targetTimeRef = useRef(0)

  const enterMainSite = useCallback(() => {
    if (doneRef.current) return
    doneRef.current = true
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    setPercent(100)
    setIsDone(true)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  useEffect(() => {
    if (isBypassedRoute || isDone) return

    if (window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }

    const seekVideo = () => {
      rafRef.current = null
      if (doneRef.current) return
      const vid = videoRef.current
      if (vid && vid.readyState >= 1 && Number.isFinite(vid.duration) && vid.duration > 0) {
        const clamped = Math.min(Math.max(targetTimeRef.current, 0), Math.max(0, vid.duration - 0.01))
        if (!vid.seeking && Math.abs(vid.currentTime - clamped) > 0.01) {
          vid.currentTime = clamped
        }
      }
    }

    const syncScroll = () => {
      if (doneRef.current) return
      const track = trackRef.current
      if (!track) return

      const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight)
      const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll))
      const nextPercent = Math.round(progress * 100)
      setPercent(nextPercent)

      const vid = videoRef.current
      if (vid && Number.isFinite(vid.duration) && vid.duration > 0) {
        targetTimeRef.current = progress * vid.duration
        if (rafRef.current === null) {
          rafRef.current = window.requestAnimationFrame(seekVideo)
        }
      }

      if (progress >= 0.99) {
        enterMainSite()
      }
    }

    const onLoadedMetadata = () => {
      const vid = videoRef.current
      if (vid) {
        vid.pause()
        syncScroll()
      }
    }

    const vid = videoRef.current
    if (vid && vid.readyState >= 1) {
      vid.pause()
      syncScroll()
    }

    window.addEventListener('scroll', syncScroll, { passive: true })
    window.addEventListener('resize', syncScroll, { passive: true })
    vid?.addEventListener('loadedmetadata', onLoadedMetadata)
    vid?.addEventListener('loadeddata', onLoadedMetadata)

    return () => {
      window.removeEventListener('scroll', syncScroll)
      window.removeEventListener('resize', syncScroll)
      vid?.removeEventListener('loadedmetadata', onLoadedMetadata)
      vid?.removeEventListener('loadeddata', onLoadedMetadata)
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [isBypassedRoute, isDone, enterMainSite])

  if (isBypassedRoute || isDone) {
    return null
  }

  return (
    <>
      <div id="scroll-track" ref={trackRef} className="relative w-full h-[300vh]" />

      <div
        id="intro-stage"
        role="dialog"
        aria-modal="true"
        aria-label="Shri Fragrance Scroll Intro"
        className="fixed inset-0 z-[100] flex flex-col items-center justify-between bg-[#EFE1CA] px-4 py-5 sm:py-7 select-none overflow-hidden"
      >
        {/* Top Scroll Progress Indicator */}
        <div className="pointer-events-none relative z-20 flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF6EE]/92 border border-[#B88A3B]/45 px-5 py-1.5 backdrop-blur-sm shadow-sm">
            <span
              id="scroll-label"
              className="text-xs sm:text-sm font-semibold tracking-[0.14em] uppercase text-[#4A1216] tabular-nums"
            >
              {percent >= 99 ? '100% - WELCOME' : `SCROLL TO OPEN ${percent}%`}
            </span>
          </div>
          {percent < 99 && (
            <ArrowDown className="w-4 h-4 text-[#5E121B] mt-1.5 animate-bounce" />
          )}
        </div>

        {/* Center Video Stage */}
        <div className="relative z-10 flex-1 w-full flex items-center justify-center min-h-0 py-3">
          <div className="relative w-full max-w-[min(92vw,68vh)] aspect-[414/402] rounded-2xl overflow-hidden shadow-[0_24px_60px_-15px_rgba(62,16,12,0.34)] ring-1 ring-[#D4A853]/50 bg-[#E7D3B5]">
            <video
              id="intro-video"
              ref={videoRef}
              src="/videos/intro.mp4"
              muted
              playsInline
              preload="auto"
              className="w-full h-full object-contain object-center"
            />
          </div>
        </div>

        {/* Bottom TAP TO OPEN Action Button */}
        <div className="relative z-20 flex justify-center">
          <button
            id="tap-btn"
            type="button"
            onClick={enterMainSite}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#6B111C] hover:bg-[#4D0A12] text-[#FAF6EE] border border-[#D4A853]/65 px-7 py-3 text-xs sm:text-sm font-semibold tracking-[0.14em] uppercase shadow-[0_12px_28px_-6px_rgba(45,10,14,0.5)] transition-transform active:scale-95 cursor-pointer"
          >
            <span>TAP TO OPEN</span>
          </button>
        </div>
      </div>
    </>
  )
}
