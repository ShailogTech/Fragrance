'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'

type IntroPhase = 'closed' | 'opening' | 'revealed' | 'ignited'

const BYPASSED_PREFIXES = ['/admin', '/invoice']

export default function IncenseBoxIntro() {
  const pathname = usePathname()
  const isBypassedRoute = BYPASSED_PREFIXES.some((prefix) => pathname?.startsWith(prefix))

  const [phase, setPhase] = useState<IntroPhase>('closed')
  const [isClosing, setIsClosing] = useState(false)
  const [isDone, setIsDone] = useState(false)
  const timersRef = useRef<number[]>([])
  const startedRef = useRef(false)

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id))
    timersRef.current = []
  }, [])

  const finishIntro = useCallback(() => {
    clearTimers()
    setIsClosing(true)
    const doneTimer = window.setTimeout(() => {
      setIsDone(true)
    }, 680)
    timersRef.current.push(doneTimer)
  }, [clearTimers])

  useEffect(() => {
    return () => clearTimers()
  }, [clearTimers])

  // Lock page scroll while intro is active.
  useEffect(() => {
    if (isBypassedRoute || isDone) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [isBypassedRoute, isDone])

  const handleOpenBox = useCallback(() => {
    if (startedRef.current) return
    startedRef.current = true

    setPhase('opening')

    timersRef.current.push(
      window.setTimeout(() => {
        setPhase('revealed')
      }, 750),
    )

    timersRef.current.push(
      window.setTimeout(() => {
        setPhase('ignited')
      }, 1900),
    )

    timersRef.current.push(
      window.setTimeout(() => {
        finishIntro()
      }, 4400),
    )
  }, [finishIntro])

  if (isBypassedRoute || isDone) {
    return null
  }

  const lidOpen = phase !== 'closed'
  const stickRisen = phase === 'revealed' || phase === 'ignited'
  const emberLit = phase === 'ignited'

  const statusText =
    phase === 'closed'
      ? 'Tap to Open'
      : phase === 'opening'
        ? 'Opening Sacred Packaging...'
        : phase === 'revealed'
          ? 'Awakening the Incense...'
          : 'Aroma Rising into Your Space'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shri Fragrance Agarbatti Introduction"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-between overflow-hidden select-none transition-opacity duration-700 ${
        isClosing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 42%, #FFFDF8 0%, #FAF3E2 54%, #EEDEC0 100%)',
      }}
    >
      {/* Ambient champagne gold backdrop aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 46%, rgba(212, 168, 83, 0.24) 0%, rgba(184, 138, 59, 0.08) 38%, transparent 68%)',
        }}
      />

      {/* Top instruction header */}
      <div className="relative z-20 pt-7 sm:pt-10 px-4 text-center">
        <p
          key={phase}
          className="inline-flex items-center gap-2 rounded-full border border-[#B88A3B]/35 bg-white/80 px-5 py-1.5 text-xs sm:text-sm font-medium tracking-[0.12em] uppercase text-[#5E121B] backdrop-blur-sm shadow-xs transition-all duration-300"
        >
          <span>{statusText}</span>
        </p>
      </div>

      {/* Center Stage: Rigid Branded Incense Box + Rising Stick + Ember & Smoke */}
      <div className="relative z-10 flex-1 w-full flex items-center justify-center px-4">
        <div
          className="relative flex flex-col items-center justify-end pt-28 sm:pt-36 pb-4"
          style={{ perspective: '1200px' }}
        >
          {/* Interactive Clickable Packaging Container (strictly non-shaking) */}
          <button
            type="button"
            onClick={handleOpenBox}
            aria-label="Tap to open Shri Fragrance incense box"
            className={`group relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B88A3B] rounded-lg ${
              phase === 'closed' ? 'cursor-pointer' : 'cursor-default'
            }`}
          >
            {/* Flowing Organic Incense Smoke Wisps (visible once ignited) */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute left-1/2 -translate-x-1/2 -top-[185px] sm:-top-[215px] w-28 h-44 transition-opacity duration-1000 ${
                emberLit ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <svg viewBox="0 0 120 180" fill="none" className="w-full h-full overflow-visible">
                <path
                  d="M60 175 C52 145, 72 122, 58 92 C46 66, 70 40, 56 12"
                  stroke="#9C8F82"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  className={emberLit ? 'intro-smoke-wisp-1' : ''}
                  style={{ filter: 'blur(2.5px)' }}
                />
                <path
                  d="M62 175 C72 142, 48 118, 66 86 C78 62, 50 35, 68 8"
                  stroke="#B8ADA1"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  className={emberLit ? 'intro-smoke-wisp-2' : ''}
                  style={{ filter: 'blur(3px)' }}
                />
                <path
                  d="M59 175 C50 150, 68 128, 56 98 C45 72, 65 48, 54 20"
                  stroke="#D8CFC4"
                  strokeWidth="4"
                  strokeLinecap="round"
                  className={emberLit ? 'intro-smoke-wisp-3' : ''}
                  style={{ filter: 'blur(4px)' }}
                />
              </svg>
            </div>

            {/* Single Agarbatti Stick Emerging From Box Interior */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-0 flex flex-col items-center z-10 transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: stickRisen ? 'translateY(-118px)' : 'translateY(18px)',
                opacity: lidOpen ? 1 : 0,
              }}
            >
              {/* Tip ember & subtle ash cap */}
              <div className="relative w-[5px] h-[6px] rounded-t-full bg-[#3A2820]">
                <span
                  className={`absolute inset-0 rounded-full transition-all duration-700 ${
                    emberLit ? 'bg-[#FF6319] intro-ember-glow opacity-100' : 'opacity-0'
                  }`}
                />
              </div>
              {/* Masala incense body */}
              <div className="w-[4.5px] h-[112px] sm:h-[128px] bg-gradient-to-r from-[#5A3A28] via-[#7A5138] to-[#4A2E1F] shadow-sm" />
              {/* Slender natural bamboo core */}
              <div className="w-[2px] h-[54px] bg-gradient-to-r from-[#C8A46B] to-[#A68049]" />
            </div>

            {/* Hinged Top Carton Lid (hinges cleanly backward from top rear seam) */}
            <div
              className="relative z-20 mx-auto w-[166px] sm:w-[198px] h-[30px] sm:h-[34px] rounded-t-md border border-b-0 border-[#D4A853]/75 bg-gradient-to-b from-[#6B1320] to-[#4F0C16] shadow-md transition-transform duration-[850ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transformOrigin: '50% 100%',
                transform: lidOpen ? 'rotateX(-118deg)' : 'rotateX(0deg)',
                transformStyle: 'preserve-3d',
              }}
            >
              {/* Front exterior face of lid */}
              <div
                className="absolute inset-0 rounded-t-md flex items-center justify-center"
                style={{ backfaceVisibility: 'hidden' }}
              >
                <div className="absolute inset-x-3 top-1.5 h-[1px] bg-[#D4A853]/65" />
                <span className="text-[8px] sm:text-[9px] tracking-[0.26em] text-[#E5C16C] uppercase font-medium">
                  Sacred Series
                </span>
              </div>
              {/* Inner underside face revealed when hinged open */}
              <div
                className="absolute inset-0 rounded-t-md bg-gradient-to-b from-[#2A060B] to-[#3B0911] border border-[#D4A853]/40 flex items-center justify-center"
                style={{ transform: 'rotateX(180deg)', backfaceVisibility: 'hidden' }}
              >
                <div className="h-[1px] w-16 bg-[#D4A853]/35" />
              </div>
            </div>

            {/* Inner Cavity Tray + Bundle Visible When Lid Hinges Open */}
            <div
              className={`relative z-0 mx-auto w-[162px] sm:w-[194px] overflow-hidden bg-[#1D0609] border-x border-[#D4A853]/40 transition-all duration-500 ${
                lidOpen ? 'h-4 sm:h-5 opacity-100' : 'h-0 opacity-0'
              }`}
            >
              <div className="flex items-end justify-center gap-1.5 h-full px-6 pb-0.5">
                {Array.from({ length: 7 }).map((_, idx) => (
                  <span
                    key={idx}
                    className="w-[3px] h-2.5 sm:h-3 rounded-t-full bg-[#6A4530]/90"
                  />
                ))}
              </div>
            </div>

            {/* Rigid Front Box Packaging With Exact Static Official Logo */}
            <div className="relative z-20 w-[166px] sm:w-[198px] h-[250px] sm:h-[296px] rounded-b-lg bg-gradient-to-b from-[#64111D] via-[#530C16] to-[#3B070E] border border-[#D4A853]/75 shadow-[0_24px_48px_-14px_rgba(45,14,10,0.45)] flex flex-col items-center justify-between py-5 px-4">
              {/* Right subtle box depth edge */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 -right-[10px] w-[10px] h-full rounded-br-md bg-gradient-to-b from-[#430911] to-[#290409] border-r border-b border-[#D4A853]/40 skew-y-[22deg] origin-top-left"
              />

              {/* Inner metallic hairline frame */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-2.5 rounded border border-[#D4A853]/30"
              />

              {/* Box Top Foil Header */}
              <div className="relative z-10 text-center">
                <span className="block text-[8px] sm:text-[9px] tracking-[0.28em] text-[#E5C16C] uppercase">
                  Since 1948
                </span>
                <div className="mx-auto mt-1.5 h-[1px] w-14 bg-gradient-to-r from-transparent via-[#D4A853]/80 to-transparent" />
              </div>

              {/* Exact Official SHRI Logo Asset — Strictly Static & Undistorted */}
              <div className="relative z-10 w-[108px] sm:w-[130px] aspect-square rounded-xl bg-white p-1.5 sm:p-2 shadow-[0_6px_18px_rgba(0,0,0,0.28)] ring-1 ring-[#D4A853]/60 flex items-center justify-center">
                <img
                  src="/images/shri-official-logo.jpg"
                  alt="Shri Official Brand Logo"
                  className="w-full h-full object-contain object-center"
                  draggable={false}
                />
              </div>

              {/* Box Bottom Foil Caption */}
              <div className="relative z-10 text-center space-y-1">
                <div className="mx-auto mb-1.5 h-[1px] w-14 bg-gradient-to-r from-transparent via-[#D4A853]/80 to-transparent" />
                <p
                  className="text-xs sm:text-sm font-semibold tracking-[0.14em] text-[#FAF3E2]"
                  style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
                >
                  SHRI FRAGRANCE
                </p>
                <p className="text-[8px] sm:text-[9px] tracking-[0.18em] uppercase text-[#E5C16C]/85">
                  Pure Temple Agarbathi
                </p>
              </div>
            </div>

            {/* Subtle Floor Shadow Beneath Standing Carton */}
            <div
              aria-hidden="true"
              className="pointer-events-none mx-auto -mt-1 h-4 w-[180px] sm:w-[216px] rounded-full blur-md"
              style={{
                background: 'radial-gradient(ellipse, rgba(59, 18, 12, 0.34), transparent 72%)',
              }}
            />
          </button>
        </div>
      </div>

      {/* Bottom Bar with Skip Control */}
      <div className="relative z-20 w-full max-w-5xl mx-auto px-5 sm:px-8 pb-6 flex items-center justify-between">
        <span className="text-[11px] font-medium tracking-[0.18em] text-[#5E121B]/75 uppercase">
          Shri Fragrance · Est. 1948
        </span>

        <button
          type="button"
          onClick={finishIntro}
          className="rounded-full border border-[#B88A3B]/45 bg-white/85 px-4 py-1.5 text-xs font-medium text-[#5E121B] backdrop-blur-sm transition hover:bg-[#5E121B] hover:text-[#FAF6EE] cursor-pointer shadow-xs"
        >
          Skip →
        </button>
      </div>
    </div>
  )
}
