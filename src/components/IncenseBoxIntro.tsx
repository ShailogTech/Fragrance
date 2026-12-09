'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { usePathname } from 'next/navigation'
import { ArrowDown } from 'lucide-react'

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const norm = (p: number, start: number, end: number) => clamp01((p - start) / (end - start))
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

const INCENSE_STICKS = [
  { angle: -9.5, heightPct: 92, xPct: -34 },
  { angle: -7, heightPct: 96, xPct: -25 },
  { angle: -4.5, heightPct: 98, xPct: -17 },
  { angle: -2, heightPct: 100, xPct: -8 },
  { angle: 0, heightPct: 100, xPct: 0 },
  { angle: 2, heightPct: 99, xPct: 8 },
  { angle: 4.5, heightPct: 97, xPct: 17 },
  { angle: 7, heightPct: 95, xPct: 25 },
  { angle: 9.5, heightPct: 91, xPct: 34 },
] as const

const STAGE_CAPTIONS = [
  'SCROLL TO DISCOVER',
  'OPENING THE SACRED BOX',
  'HANDCRAFTED TEMPLE AGARBATHI',
  'AWAKENING THE SACRED EMBERS',
  'ESSENCE OF SHRI',
  'ENTERING SHRI FRAGRANCE',
] as const

export default function IncenseBoxIntro() {
  const pathname = usePathname()
  const isHomeRoute = pathname === '/' || pathname === ''

  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number | null>(null)
  const stageNumRef = useRef(0)

  const [stageIdx, setStageIdx] = useState(0)

  const applyProgress = useCallback((p: number) => {
    const stageEl = stageRef.current
    if (!stageEl) return

    const openT = easeOutCubic(norm(p, 0.1, 0.34))
    const revealT = easeOutCubic(norm(p, 0.28, 0.56))
    const igniteT = norm(p, 0.52, 0.72)
    const smokeT = easeOutCubic(norm(p, 0.66, 0.94))
    const shriT = easeOutCubic(norm(p, 0.72, 0.9))
    const exitFade = norm(p, 0.94, 1.0)
    const promptFade = 1 - norm(p, 0.04, 0.16)

    stageEl.style.setProperty('--open', openT.toFixed(4))
    stageEl.style.setProperty('--reveal', revealT.toFixed(4))
    stageEl.style.setProperty('--ignite', igniteT.toFixed(4))
    stageEl.style.setProperty('--smoke', smokeT.toFixed(4))
    stageEl.style.setProperty('--shri', shriT.toFixed(4))
    stageEl.style.setProperty('--exit', exitFade.toFixed(4))
    stageEl.style.setProperty('--prompt-alpha', promptFade.toFixed(4))
    stageEl.style.setProperty('--progress', `${Math.round(p * 100)}%`)

    let nextStage = 0
    if (p >= 0.92) nextStage = 5
    else if (p >= 0.7) nextStage = 4
    else if (p >= 0.54) nextStage = 3
    else if (p >= 0.3) nextStage = 2
    else if (p >= 0.1) nextStage = 1

    if (nextStage !== stageNumRef.current) {
      stageNumRef.current = nextStage
      setStageIdx(nextStage)
    }
  }, [])

  useEffect(() => {
    if (!isHomeRoute) return

    const updateFromScroll = () => {
      rafRef.current = null
      const sec = sectionRef.current
      if (!sec) return
      const rect = sec.getBoundingClientRect()
      const scrollable = Math.max(1, sec.offsetHeight - window.innerHeight)
      const p = clamp01(-rect.top / scrollable)
      applyProgress(p)
    }

    const onScrollOrResize = () => {
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(updateFromScroll)
      }
    }

    updateFromScroll()
    window.addEventListener('scroll', onScrollOrResize, { passive: true })
    window.addEventListener('resize', onScrollOrResize, { passive: true })

    return () => {
      window.removeEventListener('scroll', onScrollOrResize)
      window.removeEventListener('resize', onScrollOrResize)
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [isHomeRoute, applyProgress])

  const handleSkip = useCallback(() => {
    const sec = sectionRef.current
    if (!sec) return
    const targetTop = sec.offsetTop + sec.offsetHeight
    window.scrollTo({ top: targetTop, behavior: 'smooth' })
  }, [])

  if (!isHomeRoute) {
    return null
  }

  const initialVars = {
    '--open': '0',
    '--reveal': '0',
    '--ignite': '0',
    '--smoke': '0',
    '--shri': '0',
    '--exit': '0',
    '--prompt-alpha': '1',
    '--progress': '0%',
  } as CSSProperties

  return (
    <section
      id="intro-scroll-experience"
      ref={sectionRef}
      aria-label="Shri Fragrance Scroll-Driven Agarbatti Experience"
      className="relative w-full h-[460svh] bg-[#F7ECDA]"
      style={{ overflowX: 'clip' }}
    >
      <div
        id="intro-pinned-stage"
        ref={stageRef}
        style={initialVars}
        className="sticky top-0 left-0 w-full min-h-[100svh] h-[100svh] flex flex-col items-center justify-between overflow-hidden select-none"
      >
        {/* Full-screen Warm Ivory & Champagne-Gold Atmospheric Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 42%, #FFFDF8 0%, #FAF1DC 50%, #EBD7B4 100%)',
          }}
        />

        {/* Subtle Sanctuary Lighting Halo (intensifies cleanly as sticks ignite) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-150"
          style={{
            background:
              'radial-gradient(circle at 50% 46%, rgba(212, 168, 83, 0.34) 0%, rgba(184, 138, 59, 0.14) 36%, transparent 66%)',
            opacity: 'calc(0.35 + var(--ignite) * 0.55)',
          }}
        />

        {/* Subtle Indian Temple Arch Filigree Silhouette */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 720"
          preserveAspectRatio="xMidYMin slice"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.14] text-[#9E6822]"
          fill="none"
        >
          <path
            d="M120 720 V290 C120 180 280 95 600 45 C920 95 1080 180 1080 290 V720"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M190 720 V310 C190 215 330 140 600 95 C870 140 1010 215 1010 310 V720"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="6 6"
          />
        </svg>

        {/* Top Header Caption + Stage Progress */}
        <div className="relative z-30 w-full flex flex-col items-center pt-5 sm:pt-7 px-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#B88A3B]/45 bg-[#FFFDF8]/85 px-4 sm:px-5 py-1.5 backdrop-blur-sm shadow-xs">
            <span className="text-[11px] sm:text-xs font-semibold tracking-[0.18em] uppercase text-[#5E121B]">
              {STAGE_CAPTIONS[stageIdx]}
            </span>
          </div>

          <div
            className="mt-2 flex flex-col items-center transition-opacity"
            style={{ opacity: 'var(--prompt-alpha)' }}
          >
            <ArrowDown className="w-4 h-4 text-[#8B1A1A] animate-bounce" />
          </div>
        </div>

        {/* Central Immersive Vertical Packaging & Smoke Scene */}
        <div className="relative z-20 flex-1 w-full flex flex-col items-center justify-end pb-[4svh] sm:pb-[5.5svh] px-4">
          <div
            className="relative flex flex-col items-center"
            style={{ perspective: '1300px' }}
          >
            {/* STAGE 5: Organic Smoke Wisps + Gradual "SHRI" Formation Strictly Between Tips & Caption */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-[calc(100%+clamp(64px,12svh,112px))] left-1/2 -translate-x-1/2 w-[260px] sm:w-[340px] h-[clamp(96px,16svh,150px)] flex flex-col items-center justify-center z-30"
              style={{ opacity: 'var(--smoke)' }}
            >
              {/* Misty rising smoke curls connecting burning tips upward into SHRI */}
              <svg
                viewBox="0 0 320 180"
                fill="none"
                className="absolute inset-0 w-full h-full overflow-visible"
              >
                <path
                  d="M110 178 C98 142, 130 118, 114 82 C102 52, 130 28, 120 4"
                  stroke="#B4A696"
                  strokeWidth="5"
                  strokeLinecap="round"
                  className="intro-smoke-wisp-1"
                  style={{ filter: 'blur(4px)' }}
                />
                <path
                  d="M142 180 C154 140, 124 114, 146 78 C158 48, 134 24, 150 2"
                  stroke="#CBBCA9"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  className="intro-smoke-wisp-2"
                  style={{ filter: 'blur(4.5px)' }}
                />
                <path
                  d="M160 180 C150 138, 178 112, 160 76 C145 45, 174 20, 162 0"
                  stroke="#E0D3C3"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  className="intro-smoke-wisp-3"
                  style={{ filter: 'blur(5.5px)' }}
                />
                <path
                  d="M180 180 C192 142, 164 115, 188 78 C202 48, 174 24, 192 4"
                  stroke="#CBBCA9"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  className="intro-smoke-wisp-2"
                  style={{ filter: 'blur(4.5px)' }}
                />
                <path
                  d="M210 178 C198 144, 224 120, 208 84 C196 54, 220 28, 210 8"
                  stroke="#B4A696"
                  strokeWidth="5"
                  strokeLinecap="round"
                  className="intro-smoke-wisp-1"
                  style={{ filter: 'blur(4px)' }}
                />
              </svg>

              {/* Softly Materializing "SHRI" Formed Out of Rising Incense Vapor */}
              <div
                className="relative z-10 text-center"
                style={{
                  opacity: 'var(--shri)',
                  transform:
                    'translateY(calc((1 - var(--shri)) * 18px)) scale(calc(0.88 + var(--shri) * 0.12))',
                  filter: 'blur(calc((1 - var(--shri)) * 7px))',
                }}
              >
                <span
                  className="block text-[clamp(2rem,5.2svh,3.6rem)] font-bold tracking-[0.24em] text-[#6A2B26]/85 leading-none"
                  style={{
                    fontFamily: 'var(--font-display), Georgia, serif',
                    textShadow:
                      '0 0 16px rgba(255, 251, 242, 0.98), 0 0 34px rgba(212, 168, 83, 0.55), 0 2px 12px rgba(94, 18, 27, 0.18)',
                  }}
                >
                  SHRI
                </span>
                <span className="block mt-1 text-[9px] sm:text-[11px] font-medium tracking-[0.3em] uppercase text-[#7C4F19]/90">
                  Sacred Temple Fragrance
                </span>
              </div>
            </div>

            {/* Tall Vertical Agarbatti Carton + Hinged Lid + Emerging Stick Bunch */}
            <div className="relative w-[clamp(136px,35vw,204px)]">
              {/* STAGES 3 & 4: Coordinated Bunch of 9 Emerging Agarbatti Sticks + Simultaneous Tip Embers */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[calc(100%-26px)] w-[126px] sm:w-[162px] h-[clamp(86px,14svh,126px)] overflow-hidden z-10"
              >
                <div
                  className="w-full h-full relative flex items-end justify-center"
                  style={{
                    transform: 'translateY(calc((1 - var(--reveal)) * 105px))',
                    opacity: 'calc(min(1, var(--open) * 3))',
                  }}
                >
                  {INCENSE_STICKS.map((stick, i) => (
                    <div
                      key={i}
                      className="absolute bottom-0 flex flex-col items-center origin-bottom"
                      style={{
                        height: `${stick.heightPct}%`,
                        transform: `translateX(${stick.xPct}px) rotate(${stick.angle}deg)`,
                      }}
                    >
                      {/* Simultaneous Orange-Red Ember Glow at Top Tip */}
                      <div className="relative w-[4px] sm:w-[4.5px] h-[5px] rounded-t-full bg-[#38251C]">
                        <span
                          className="absolute -inset-[1px] rounded-full"
                          style={{
                            opacity: 'var(--ignite)',
                            background:
                              'radial-gradient(circle, #FFF3C4 0%, #FF6B1A 50%, #C92A00 90%, transparent 100%)',
                            boxShadow:
                              '0 0 10px 3px rgba(255, 96, 20, 0.85), 0 0 20px 6px rgba(255, 190, 80, 0.45)',
                          }}
                        />
                      </div>
                      {/* Hand-rolled dark sandalwood masala coating */}
                      <div className="w-[3.5px] sm:w-[4px] flex-1 bg-gradient-to-r from-[#4E3122] via-[#754D36] to-[#3E2519] rounded-t-[1px]" />
                      {/* Natural bamboo base inside carton opening */}
                      <div className="w-[1.8px] h-[28px] bg-gradient-to-r from-[#C8A46B] to-[#9E7842]" />
                    </div>
                  ))}
                </div>
              </div>

              {/* STAGE 2: Hinged Top Flap (flips back along top rear hinge seam) */}
              <div
                className="relative z-20 w-full h-[26px] sm:h-[32px] rounded-t-md border border-b-0 border-[#D4A853]/80 bg-gradient-to-b from-[#731421] to-[#540D17] shadow-sm"
                style={{
                  transformOrigin: '50% 100%',
                  transform: 'rotateX(calc(var(--open) * -122deg))',
                  transformStyle: 'preserve-3d',
                }}
              >
                {/* Exterior Flap */}
                <div
                  className="absolute inset-0 rounded-t-md flex items-center justify-center px-3"
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  <div className="w-full h-[1px] bg-[#D4A853]/55" />
                </div>
                {/* Interior Burgundy Underside Revealed When Hinged Open */}
                <div
                  className="absolute inset-0 rounded-t-md bg-gradient-to-b from-[#2A050A] to-[#430912] border border-[#D4A853]/40"
                  style={{ transform: 'rotateX(180deg)', backfaceVisibility: 'hidden' }}
                />
              </div>

              {/* Carton Interior Opening Cavity Revealed Beneath Flap */}
              <div
                className="relative z-0 mx-auto w-[96%] bg-[#1E0508] border-x border-[#D4A853]/45 overflow-hidden"
                style={{
                  height: 'calc(var(--open) * 18px)',
                  opacity: 'var(--open)',
                }}
              >
                <div
                  className="w-full h-full"
                  style={{
                    background:
                      'radial-gradient(ellipse at 50% 100%, rgba(212, 168, 83, 0.32), transparent 80%)',
                  }}
                />
              </div>

              {/* Tall Vertical Agarbatti Carton Body (Deep Burgundy + Champagne Gold + Exact Static Logo) */}
              <div className="relative z-20 w-full h-[clamp(224px,37svh,376px)] rounded-b-lg bg-gradient-to-b from-[#6A111D] via-[#530C16] to-[#3B060D] border border-[#D4A853]/80 shadow-[0_24px_50px_-14px_rgba(45,12,8,0.5)] flex flex-col items-center justify-between py-3 sm:py-4 px-3 sm:px-4">
                {/* 3D Side Gusset Depth */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 -right-[9px] sm:-right-[11px] w-[9px] sm:w-[11px] h-full rounded-br-md bg-gradient-to-b from-[#430810] to-[#280308] border-r border-b border-[#D4A853]/45 skew-y-[22deg] origin-top-left"
                />

                {/* Double Champagne Gold Inner Border Lines */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[6px] sm:inset-[8px] rounded-[4px] border border-[#D4A853]/45"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[10px] sm:inset-[12px] rounded-[2px] border border-[#D4A853]/20"
                />

                {/* Top Traditional Corner Filigree Accents + Heritage Band */}
                <div className="relative z-10 w-full text-center pt-1">
                  <span className="block text-[8px] sm:text-[9px] tracking-[0.26em] text-[#E5C16C] uppercase">
                    Sacred Series · Est. 1948
                  </span>
                  <div className="mx-auto mt-1.5 h-[1px] w-12 sm:w-16 bg-gradient-to-r from-transparent via-[#D4A853]/80 to-transparent" />
                </div>

                {/* EXACT SHRI Official Logo — Strictly Static, Unrotated & Undistorted */}
                <div className="relative z-10 w-[64%] aspect-square rounded-lg bg-white p-1.5 shadow-[0_6px_16px_rgba(0,0,0,0.3)] ring-1 ring-[#D4A853]/70 flex items-center justify-center">
                  <img
                    src="/images/shri-official-logo.jpg"
                    alt="Shri Official Brand Logo"
                    className="w-full h-full object-contain object-center"
                    draggable={false}
                  />
                </div>

                {/* Packaging Typography & Lotus Ornament */}
                <div className="relative z-10 text-center space-y-1 pb-0.5">
                  <p
                    className="text-xs sm:text-sm font-semibold tracking-[0.12em] text-[#FAF3E2] leading-tight"
                    style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
                  >
                    SHRI FRAGRANCE
                  </p>
                  <p className="text-[7px] sm:text-[9px] tracking-[0.18em] uppercase text-[#E5C16C]/90">
                    Pure Temple Agarbathi
                  </p>
                  {/* Traditional Indian Gold Lotus Motif */}
                  <svg
                    viewBox="0 0 64 32"
                    fill="none"
                    aria-hidden="true"
                    className="mx-auto w-9 sm:w-11 h-4 sm:h-5 text-[#D4A853]/85 pt-0.5"
                  >
                    <path
                      d="M32 3C28 11 28 20 32 27C36 20 36 11 32 3Z"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M32 27C22 23 17 15 20 8C25 11 29 18 32 27Z"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M32 27C42 23 47 15 44 8C39 11 35 18 32 27Z"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M14 29H50"
                      stroke="currentColor"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>

              {/* Grounding Surface Shadow Beneath Packaging */}
              <div
                aria-hidden="true"
                className="pointer-events-none mx-auto -mt-1.5 h-4 w-[112%] rounded-full blur-md"
                style={{
                  background: 'radial-gradient(ellipse, rgba(48, 14, 8, 0.36), transparent 72%)',
                }}
              />
            </div>
          </div>
        </div>

        {/* Bottom Progress Rail + Optional Smooth Skip */}
        <div className="relative z-30 w-full max-w-5xl mx-auto px-5 sm:px-8 pb-4 sm:pb-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-[200px]">
            <div className="h-[3px] flex-1 rounded-full bg-[#5E121B]/15 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#8B1A1A] to-[#B88A3B] rounded-full"
                style={{ width: 'var(--progress)' }}
              />
            </div>
            <span className="text-[10px] font-semibold tracking-wider text-[#5E121B]/75 uppercase whitespace-nowrap">
              SHRI · 1948
            </span>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="rounded-full border border-[#B88A3B]/45 bg-[#FFFDF8]/85 px-4 py-1.5 text-[11px] sm:text-xs font-medium text-[#5E121B] backdrop-blur-sm transition hover:bg-[#5E121B] hover:text-[#FAF6EE] cursor-pointer shadow-xs shrink-0"
          >
            Enter Store ↓
          </button>
        </div>
      </div>
    </section>
  )
}
