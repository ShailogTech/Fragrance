'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { usePathname } from 'next/navigation'
import { ArrowDown } from 'lucide-react'

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const norm = (p: number, start: number, end: number) => clamp01((p - start) / (end - start))
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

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
  'UNVEILING SACRED PACKAGING',
  'A TRADITIONAL FLAME ARRIVES',
  'IGNITING THE SACRED STICKS',
  'SACRED AROMA RISES',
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

    // Stage 2: Open carton flap + raise stick bundle smoothly
    const openT = easeOutCubic(norm(p, 0.08, 0.26))
    const revealT = easeOutCubic(norm(p, 0.16, 0.34))

    // Stage 3: Separate wooden matchstick enters from side and approaches stick tips
    const matchEnterT = easeOutCubic(norm(p, 0.25, 0.41))
    // Stage 4: Matchstick flame ignites, sweeps across all 9 tips, then gracefully withdraws
    const matchFlameT = norm(p, 0.38, 0.46) * (1 - norm(p, 0.59, 0.65))
    const matchSweepT = easeInOutCubic(norm(p, 0.45, 0.59))
    const matchExitT = norm(p, 0.58, 0.65)
    const matchAlpha = clamp01(norm(p, 0.25, 0.31) * (1 - matchExitT))

    // Matchstick X/Y coordinates relative to center stick tips
    const matchX = (1 - matchEnterT) * 145 + (0.5 - matchSweepT) * 58 + matchExitT * 95
    const matchY = (1 - matchEnterT) * 75 - matchFlameT * 10 + matchExitT * 50
    const matchTilt = -28 + matchSweepT * 24

    // Simultaneous ember illumination across all 9 sticks as flame meets tips
    const igniteT = norm(p, 0.46, 0.61)

    // Stage 5 & 6: Soft rising incense smoke + gradual "SHRI" vapor formation
    const smokeT = easeOutCubic(norm(p, 0.58, 0.78))
    const shriT = easeOutCubic(norm(p, 0.72, 0.9))
    const promptFade = 1 - norm(p, 0.03, 0.12)

    stageEl.style.setProperty('--open', openT.toFixed(4))
    stageEl.style.setProperty('--reveal', revealT.toFixed(4))
    stageEl.style.setProperty('--match-alpha', matchAlpha.toFixed(4))
    stageEl.style.setProperty('--match-x', `${matchX.toFixed(1)}px`)
    stageEl.style.setProperty('--match-y', `${matchY.toFixed(1)}px`)
    stageEl.style.setProperty('--match-rot', `${matchTilt.toFixed(1)}deg`)
    stageEl.style.setProperty('--match-flame', matchFlameT.toFixed(4))
    stageEl.style.setProperty('--ignite', igniteT.toFixed(4))
    stageEl.style.setProperty('--smoke', smokeT.toFixed(4))
    stageEl.style.setProperty('--shri', shriT.toFixed(4))
    stageEl.style.setProperty('--prompt-alpha', promptFade.toFixed(4))
    stageEl.style.setProperty('--progress', `${Math.round(p * 100)}%`)

    let nextStage = 0
    if (p >= 0.92) nextStage = 6
    else if (p >= 0.74) nextStage = 5
    else if (p >= 0.58) nextStage = 4
    else if (p >= 0.4) nextStage = 3
    else if (p >= 0.25) nextStage = 2
    else if (p >= 0.08) nextStage = 1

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
    '--match-alpha': '0',
    '--match-x': '145px',
    '--match-y': '75px',
    '--match-rot': '-28deg',
    '--match-flame': '0',
    '--ignite': '0',
    '--smoke': '0',
    '--shri': '0',
    '--prompt-alpha': '1',
    '--progress': '0%',
  } as CSSProperties

  return (
    <section
      id="intro-scroll-experience"
      ref={sectionRef}
      aria-label="Shri Fragrance Scroll-Driven 3D Agarbatti Experience"
      className="relative w-full h-[540svh] bg-[#F5E8CE]"
      style={{ overflowX: 'clip' }}
    >
      <div
        id="intro-pinned-stage"
        ref={stageRef}
        style={initialVars}
        className="sticky top-0 left-0 w-full min-h-[100svh] h-[100svh] flex flex-col items-center justify-between overflow-hidden select-none"
      >
        {/* Full-Screen Cinematic Sanctuary Background Gradient */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 38%, #FFFDF8 0%, #FAF0D8 48%, #E4CA9E 100%)',
          }}
        />

        {/* Dynamic Sanctuary Lighting Glow (Warms as Match Flame & Embers Ignite) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(235, 178, 72, 0.38) 0%, rgba(184, 138, 59, 0.16) 36%, transparent 66%)',
            opacity: 'calc(0.32 + max(var(--ignite), var(--match-flame)) * 0.65)',
          }}
        />

        {/* Carved Sandstone Temple Architecture & Pillar Framing (Balances Wide Desktop & Laptop Screens) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.18] text-[#9E6822]"
          fill="none"
        >
          {/* Left & Right Sculpted Temple Pillars */}
          <rect x="64" y="0" width="96" height="900" stroke="currentColor" strokeWidth="1.4" />
          <line x1="92" y1="0" x2="92" y2="900" stroke="currentColor" strokeWidth="0.9" />
          <line x1="132" y1="0" x2="132" y2="900" stroke="currentColor" strokeWidth="0.9" />
          <rect x="1440" y="0" width="96" height="900" stroke="currentColor" strokeWidth="1.4" />
          <line x1="1468" y1="0" x2="1468" y2="900" stroke="currentColor" strokeWidth="0.9" />
          <line x1="1508" y1="0" x2="1508" y2="900" stroke="currentColor" strokeWidth="0.9" />

          {/* Grand Central Sanctuary Arch */}
          <path
            d="M210 900 V340 C210 190 420 90 800 36 C1180 90 1390 190 1390 340 V900"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path
            d="M280 900 V355 C280 225 465 135 800 84 C1135 135 1320 225 1320 355 V900"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="7 7"
          />
        </svg>

        {/* Warm Foreground Sandstone / Teak Sanctuary Altar Shelf */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[23svh] sm:h-[25svh] border-t border-[#B88A3B]/35"
          style={{
            background:
              'linear-gradient(180deg, rgba(214, 180, 128, 0.92) 0%, rgba(178, 134, 82, 0.96) 55%, rgba(118, 76, 40, 0.98) 100%)',
            boxShadow: 'inset 0 10px 28px rgba(255, 246, 224, 0.45)',
          }}
        />

        {/* Ambient Left Brass Diya Silhouette + Glow on Tablet/Desktop Sanctuary Shelf */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:flex flex-col items-center absolute bottom-[11svh] left-[10vw] lg:left-[16vw] opacity-85"
        >
          <div
            className="w-6 h-8 rounded-full blur-[5px]"
            style={{
              background: 'radial-gradient(circle, #FFF4B8 0%, #FF8C1A 55%, transparent 100%)',
            }}
          />
          <div className="w-16 h-3 rounded-b-full bg-gradient-to-b from-[#D4A853] to-[#7A541C] border border-[#F5DDA0]/50 shadow-lg" />
          <div className="w-4 h-7 bg-gradient-to-r from-[#A67B2E] via-[#E5C16C] to-[#7A541C]" />
          <div className="w-12 h-2 rounded-full bg-[#5C3E14] shadow-md" />
        </div>

        {/* Ambient Right Scattered Sacred Petals on Sanctuary Table */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute bottom-[10svh] right-[12vw] lg:right-[17vw]"
        >
          <span className="inline-block w-5 h-3.5 rounded-full bg-[#9B1B30]/75 rotate-12 blur-[0.4px] shadow-xs" />
          <span className="inline-block w-4 h-3 rounded-full bg-[#D4A853]/80 -rotate-24 ml-3 translate-y-2 blur-[0.4px]" />
          <span className="inline-block w-6 h-4 rounded-full bg-[#7A1925]/70 rotate-45 ml-2 -translate-y-1 blur-[0.5px]" />
        </div>

        {/* Top Header Caption + Direction Cue */}
        <div className="relative z-30 w-full flex flex-col items-center pt-4 sm:pt-6 px-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#B88A3B]/50 bg-[#FFFDF8]/90 px-4 sm:px-5 py-1.5 backdrop-blur-sm shadow-sm">
            <span className="text-[10px] sm:text-xs font-semibold tracking-[0.2em] uppercase text-[#5E121B]">
              {STAGE_CAPTIONS[stageIdx]}
            </span>
          </div>

          <div
            className="mt-1.5 flex flex-col items-center transition-opacity"
            style={{ opacity: 'var(--prompt-alpha)' }}
          >
            <ArrowDown className="w-4 h-4 text-[#8B1A1A] animate-bounce" />
          </div>
        </div>

        {/* Central Immersive Vertical Packaging + Matchstick Ignition + Smoke Scene */}
        <div className="relative z-20 flex-1 w-full flex flex-col items-center justify-end pb-[5.5svh] sm:pb-[7svh] px-4">
          <div
            className="relative flex flex-col items-center"
            style={{ perspective: '1400px' }}
          >
            {/* STAGES 5 & 6: Soft Incense Smoke + Gradual "SHRI" Vapor Calligraphy */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-[calc(100%+clamp(70px,13svh,122px))] left-1/2 -translate-x-1/2 w-[280px] sm:w-[400px] h-[clamp(102px,17svh,165px)] flex flex-col items-center justify-center z-30"
              style={{ opacity: 'var(--smoke)' }}
            >
              {/* Multi-Wisp Translucent Rising Smoke Plumes */}
              <svg
                viewBox="0 0 360 180"
                fill="none"
                className="absolute inset-0 w-full h-full overflow-visible"
              >
                <path
                  d="M115 178 C100 140, 140 116, 120 78 C106 48, 138 24, 126 4"
                  stroke="#B4A696"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  className="intro-smoke-wisp-1"
                  style={{ filter: 'blur(4px)' }}
                />
                <path
                  d="M148 180 C162 138, 130 112, 152 74 C166 44, 140 20, 158 2"
                  stroke="#CBBCA9"
                  strokeWidth="6"
                  strokeLinecap="round"
                  className="intro-smoke-wisp-2"
                  style={{ filter: 'blur(4.5px)' }}
                />
                <path
                  d="M180 180 C168 134, 200 108, 180 72 C164 42, 196 18, 182 0"
                  stroke="#E0D3C3"
                  strokeWidth="7"
                  strokeLinecap="round"
                  className="intro-smoke-wisp-3"
                  style={{ filter: 'blur(5.5px)' }}
                />
                <path
                  d="M210 180 C222 140, 194 114, 218 76 C232 46, 204 22, 222 4"
                  stroke="#CBBCA9"
                  strokeWidth="6"
                  strokeLinecap="round"
                  className="intro-smoke-wisp-2"
                  style={{ filter: 'blur(4.5px)' }}
                />
                <path
                  d="M242 178 C228 142, 256 118, 238 82 C226 52, 250 26, 240 8"
                  stroke="#B4A696"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  className="intro-smoke-wisp-1"
                  style={{ filter: 'blur(4px)' }}
                />
              </svg>

              {/* Softly Materializing "SHRI" Formed Out of Rising Smoke */}
              <div
                className="relative z-10 text-center"
                style={{
                  opacity: 'var(--shri)',
                  transform:
                    'translateY(calc((1 - var(--shri)) * 18px)) scale(calc(0.86 + var(--shri) * 0.14))',
                  filter: 'blur(calc((1 - var(--shri)) * 8px))',
                }}
              >
                <span
                  className="block text-[clamp(2.2rem,5.8svh,4.2rem)] font-bold tracking-[0.26em] text-[#5E121B]/85 leading-none"
                  style={{
                    fontFamily: 'var(--font-display), Georgia, serif',
                    textShadow:
                      '0 0 18px rgba(255, 251, 242, 0.98), 0 0 38px rgba(212, 168, 83, 0.55), 0 2px 12px rgba(94, 18, 27, 0.16)',
                  }}
                >
                  SHRI
                </span>
                <span className="block mt-1 text-[9px] sm:text-xs font-medium tracking-[0.32em] uppercase text-[#7C4F19]/90">
                  Sacred Temple Fragrance
                </span>
              </div>
            </div>

            {/* Tall Photorealistic Indian Agarbatti Packaging Box Container */}
            <div className="relative w-[clamp(144px,36vw,232px)]">
              {/* STAGES 3 & 4: Coordinated Bunch of 9 Emerging Agarbatti Sticks + Simultaneous Tip Embers */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[calc(100%-26px)] w-[132px] sm:w-[178px] h-[clamp(90px,15svh,136px)] overflow-hidden z-10"
              >
                <div
                  className="w-full h-full relative flex items-end justify-center"
                  style={{
                    transform: 'translateY(calc((1 - var(--reveal)) * 112px))',
                    opacity: 'calc(min(1, var(--open) * 3))',
                  }}
                >
                  {INCENSE_STICKS.map((stick, i) => (
                    <div
                      key={i}
                      className="stick-item absolute bottom-0 flex flex-col items-center origin-bottom"
                      style={{
                        height: `${stick.heightPct}%`,
                        transform: `translateX(${stick.xPct}px) rotate(${stick.angle}deg)`,
                      }}
                    >
                      {/* Orange-Red Glowing Ember at Stick Tip (No Cartoon Flames) */}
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

              {/* STAGES 3 & 4: Separate Realistic Wooden Matchstick Emerging, Igniting & Lighting Stick Tips */}
              <div
                id="intro-matchstick"
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[calc(100%+clamp(58px,11svh,104px))] z-40 origin-bottom"
                style={{
                  opacity: 'var(--match-alpha)',
                  transform:
                    'translate3d(var(--match-x), var(--match-y), 0) rotate(var(--match-rot))',
                }}
              >
                <div className="relative flex flex-col items-center">
                  {/* Realistic Warm Teardrop Ignition Flame on Match Head */}
                  <div
                    className="relative -mb-1.5 flex items-center justify-center"
                    style={{
                      opacity: 'var(--match-flame)',
                      transform: 'scale(calc(0.55 + var(--match-flame) * 0.5))',
                    }}
                  >
                    <span
                      className="absolute w-9 h-11 rounded-full blur-md"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(255, 190, 65, 0.75) 0%, rgba(255, 100, 15, 0.28) 55%, transparent 100%)',
                      }}
                    />
                    <span
                      className="relative block w-3.5 h-6 rounded-t-full rounded-b-[45%]"
                      style={{
                        background:
                          'radial-gradient(ellipse at 50% 65%, #FFFFFF 0%, #FFE48F 38%, #FF7B1A 74%, #C73000 100%)',
                        boxShadow: '0 0 12px rgba(255, 130, 28, 0.85)',
                      }}
                    />
                  </div>
                  {/* Crimson Sulfur Match Head */}
                  <div className="w-[7px] sm:w-[8px] h-[11px] sm:h-[12px] rounded-full bg-gradient-to-b from-[#9E2216] via-[#7A180F] to-[#4A0D08] shadow-xs" />
                  {/* Realistic Wooden Match Splint */}
                  <div className="w-[4px] sm:w-[4.5px] h-[72px] sm:h-[88px] -mt-0.5 rounded-b-xs bg-gradient-to-r from-[#E6C896] via-[#F2D9AD] to-[#C8A169] border-x border-[#B38B54]/40 shadow-md" />
                </div>
              </div>

              {/* STAGE 2: Natural Top Cardboard Flap (Flips Open Back Along Rear Rim Hinge) */}
              <div
                className="relative z-20 w-full h-[26px] sm:h-[32px] rounded-t-md border border-b-0 border-[#D4A853]/80 bg-gradient-to-b from-[#731421] to-[#540D17] shadow-sm"
                style={{
                  transformOrigin: '50% 100%',
                  transform: 'rotateX(calc(var(--open) * -122deg))',
                  transformStyle: 'preserve-3d',
                }}
              >
                <div
                  className="absolute inset-0 rounded-t-md flex items-center justify-center px-3"
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  <div className="w-full h-[1px] bg-[#D4A853]/55" />
                </div>
                <div
                  className="absolute inset-0 rounded-t-md bg-gradient-to-b from-[#2A050A] to-[#430912] border border-[#D4A853]/40"
                  style={{ transform: 'rotateX(180deg)', backfaceVisibility: 'hidden' }}
                />
              </div>

              {/* Illuminated Carton Opening Cavity Revealed Beneath Flap */}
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
                      'radial-gradient(ellipse at 50% 100%, rgba(212, 168, 83, 0.35), transparent 80%)',
                  }}
                />
              </div>

              {/* Tall Vertical Agarbatti Carton Body (Matte Burgundy Cardstock + Antique Gold Foil + Static Logo) */}
              <div className="relative z-20 w-full h-[clamp(240px,40svh,410px)] rounded-b-lg bg-gradient-to-b from-[#6A111D] via-[#530C16] to-[#3B060D] border border-[#D4A853]/80 shadow-[0_26px_55px_-12px_rgba(38,10,6,0.58)] flex flex-col items-center justify-between py-3 sm:py-5 px-3 sm:px-4 overflow-hidden">
                {/* Authentic Fine Matte Cardboard Grain Overlay */}
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.14] mix-blend-soft-light"
                >
                  <filter id="cardboard-grain">
                    <feTurbulence
                      type="fractalNoise"
                      baseFrequency="0.85"
                      numOctaves="2"
                      stitchTiles="stitch"
                    />
                  </filter>
                  <rect width="100%" height="100%" filter="url(#cardboard-grain)" />
                </svg>

                {/* Crisp Left Vertical Crease Highlight for Realism */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-gradient-to-r from-[#FAF3E2]/20 to-transparent"
                />

                {/* 3D Right Carton Gusset Depth Wall */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 -right-[10px] sm:-right-[13px] w-[10px] sm:w-[13px] h-full rounded-br-md bg-gradient-to-b from-[#430810] to-[#280308] border-r border-b border-[#D4A853]/45 skew-y-[22deg] origin-top-left"
                />

                {/* Double Antique Gold Foil Border Rules */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[6px] sm:inset-[8px] rounded-[4px] border border-[#D4A853]/50"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[10px] sm:inset-[12px] rounded-[2px] border border-[#D4A853]/25"
                />

                {/* Top Traditional Foil Header */}
                <div className="relative z-10 w-full text-center pt-0.5">
                  <span className="block text-[8px] sm:text-[9px] tracking-[0.26em] text-[#E5C16C] uppercase">
                    Sacred Series · Est. 1948
                  </span>
                  <div className="mx-auto mt-1 h-[1px] w-14 sm:w-20 bg-gradient-to-r from-transparent via-[#D4A853]/85 to-transparent" />
                </div>

                {/* EXACT SHRI Official Logo — Strictly Static, Unrotated & Undistorted */}
                <div className="relative z-10 w-[62%] aspect-square rounded-lg bg-white p-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.34)] ring-1 ring-[#D4A853]/75 flex items-center justify-center">
                  <img
                    src="/images/shri-official-logo.jpg"
                    alt="Shri Official Brand Logo"
                    className="w-full h-full object-contain object-center"
                    draggable={false}
                  />
                </div>

                {/* Commercial Indian Agarbatti Pack Branding & Lotus Crest */}
                <div className="relative z-10 text-center space-y-0.5 sm:space-y-1 pb-0.5">
                  <p
                    className="text-xs sm:text-[15px] font-semibold tracking-[0.12em] text-[#FAF3E2] leading-tight"
                    style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
                  >
                    SHRI FRAGRANCE
                  </p>
                  <p className="text-[7px] sm:text-[9px] tracking-[0.16em] uppercase text-[#E5C16C]/95">
                    Pure Temple Agarbathi
                  </p>
                  <p className="text-[6.5px] sm:text-[8px] tracking-[0.12em] uppercase text-[#FAF3E2]/70">
                    Hand-Rolled · Charcoal Free
                  </p>
                  <svg
                    viewBox="0 0 64 28"
                    fill="none"
                    aria-hidden="true"
                    className="mx-auto w-8 sm:w-10 h-3.5 sm:h-4 text-[#D4A853]/85 pt-0.5"
                  >
                    <path
                      d="M32 3C28 10 28 18 32 24C36 18 36 10 32 3Z"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M32 24C22 20 17 13 20 7C25 10 29 16 32 24Z"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M32 24C42 20 47 13 44 7C39 10 35 16 32 24Z"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M14 26H50"
                      stroke="currentColor"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>

              {/* Grounding Surface Shadow on Sanctuary Table */}
              <div
                aria-hidden="true"
                className="pointer-events-none mx-auto -mt-1.5 h-5 w-[116%] rounded-full blur-md"
                style={{
                  background: 'radial-gradient(ellipse, rgba(38, 10, 4, 0.45), transparent 72%)',
                }}
              />
            </div>
          </div>
        </div>

        {/* Bottom Progress Rail + Smooth Store Entry Trigger */}
        <div className="relative z-30 w-full max-w-6xl mx-auto px-5 sm:px-8 pb-4 sm:pb-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-[210px]">
            <div className="h-[3px] flex-1 rounded-full bg-[#3B170A]/25 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#5E121B] to-[#D4A853] rounded-full"
                style={{ width: 'var(--progress)' }}
              />
            </div>
            <span className="text-[10px] font-semibold tracking-wider text-[#FAF3E2] drop-shadow-xs uppercase whitespace-nowrap">
              SHRI · 1948
            </span>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="rounded-full border border-[#D4A853]/60 bg-[#FAF6EE]/92 px-4 py-1.5 text-[11px] sm:text-xs font-semibold text-[#5E121B] backdrop-blur-sm transition hover:bg-[#5E121B] hover:text-[#FAF6EE] cursor-pointer shadow-sm shrink-0"
          >
            Enter Store ↓
          </button>
        </div>
      </div>
    </section>
  )
}
