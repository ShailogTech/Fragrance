import type { CSSProperties } from 'react'

/**
 * Decorative botanical layer for the hero headline.
 * Renders behind the copy (desktop only) with a CSS-driven bloom sequence:
 * vines draw in, petals unfold, blossoms settle. No filters, no blur, no overlays.
 */

const PETAL = 'M0 0C-9.2-8.6-10.4-22.4-1.4-32C8.2-23.6 9-9.4 0 0Z'
const LEAF = 'M0 0C4.6-6.4 14-9.4 22-5.2C15.4 1.6 5.4 3.2 0 0Z'
const BUD = 'M0 0C-5.6-6.2-5.8-14.6 0-19.4C5.8-14.6 5.6-6.2 0 0Z'

const VINE_PRIMARY =
  'M30 440C20 360 22 200 30 130C34 100 46 88 82 84C130 78 190 62 260 58C330 54 400 62 442 84C470 98 484 120 490 150C500 200 498 250 490 300'
const VINE_LOWER = 'M300 420C360 428 420 414 456 392'

type Blossom = { x: number; y: number; size: number; delay: number; spin: number }

const BLOSSOMS: Blossom[] = [
  { x: 262, y: 58, size: 1.15, delay: 0.55, spin: -22 },
  { x: 392, y: 70, size: 0.85, delay: 0.85, spin: 18 },
  { x: 494, y: 150, size: 1.05, delay: 1.15, spin: -14 },
  { x: 492, y: 268, size: 0.72, delay: 1.45, spin: 24 },
  { x: 466, y: 392, size: 0.66, delay: 1.7, spin: -18 },
]

const BUDS: Blossom[] = [
  { x: 104, y: 82, size: 0.9, delay: 1.95, spin: -12 },
  { x: 22, y: 196, size: 1, delay: 2.1, spin: 10 },
  { x: 456, y: 390, size: 0.85, delay: 2.2, spin: 16 },
]

const LEAVES: { x: number; y: number; rotate: number; delay: number; scale: number }[] = [
  { x: 150, y: 82, rotate: -22, delay: 1.5, scale: 1 },
  { x: 318, y: 58, rotate: 14, delay: 1.68, scale: 0.92 },
  { x: 448, y: 92, rotate: 42, delay: 1.86, scale: 0.9 },
  { x: 486, y: 116, rotate: 96, delay: 2.0, scale: 0.95 },
  { x: 496, y: 214, rotate: 86, delay: 2.14, scale: 0.88 },
  { x: 412, y: 410, rotate: 28, delay: 2.2, scale: 0.92 },
  { x: 352, y: 424, rotate: -12, delay: 2.3, scale: 0.8 },
  { x: 36, y: 330, rotate: -72, delay: 2.05, scale: 0.86 },
]

const OUTER_ROTATIONS = [0, 72, 144, 216, 288]

function BlossomShape({ blossom }: { blossom: Blossom }) {
  const { x, y, size, delay, spin } = blossom
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <g
        className="hero-floral-bloom"
        style={{ animationDelay: `${delay}s`, '--tilt': `${spin}deg` } as CSSProperties}
      >
        {OUTER_ROTATIONS.map((angle, index) => (
          <g key={`outer-${angle}`} transform={`rotate(${angle})`}>
            <path
              className="hero-floral-petal"
              d={PETAL}
              style={{ animationDelay: `${delay + 0.16 + index * 0.06}s` }}
            />
          </g>
        ))}
        {OUTER_ROTATIONS.map((angle, index) => (
          <g key={`inner-${angle}`} transform={`rotate(${angle + 36}) scale(0.6)`}>
            <path
              className="hero-floral-petal hero-floral-petal-inner"
              d={PETAL}
              style={{ animationDelay: `${delay + 0.34 + index * 0.05}s` }}
            />
          </g>
        ))}
        <circle
          className="hero-floral-core"
          r="3.4"
          style={{ animationDelay: `${delay + 0.66}s` }}
        />
        <circle
          className="hero-floral-core-dot"
          r="1.25"
          style={{ animationDelay: `${delay + 0.76}s` }}
        />
      </g>
    </g>
  )
}

export function HeroFlorals() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden select-none lg:block">
      <svg
        viewBox="0 0 560 470"
        className="absolute -left-[40px] -top-[92px] h-[470px] w-[560px] overflow-visible"
        fill="none"
      >
        <g className="hero-floral-sway" style={{ transformOrigin: '30px 440px' }}>
          <path className="hero-floral-vine" d={VINE_PRIMARY} pathLength={1} />
          {LEAVES.map((leaf) => (
            <g key={`leaf-${leaf.x}-${leaf.y}`} transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.rotate})`}>
              <path
                className="hero-floral-leaf"
                d={LEAF}
                transform={`scale(${leaf.scale})`}
                style={{ animationDelay: `${leaf.delay}s` }}
              />
            </g>
          ))}
          {BLOSSOMS.map((blossom) => (
            <BlossomShape key={`bloom-${blossom.x}-${blossom.y}`} blossom={blossom} />
          ))}
        </g>

        <g className="hero-floral-sway" style={{ transformOrigin: '300px 420px' }}>
          <path className="hero-floral-vine hero-floral-vine-secondary" d={VINE_LOWER} pathLength={1} />
          {BUDS.map((bud) => (
            <g key={`bud-${bud.x}-${bud.y}`} transform={`translate(${bud.x} ${bud.y}) scale(${bud.size})`}>
              <g
                className="hero-floral-bloom"
                style={{ animationDelay: `${bud.delay}s`, '--tilt': `${bud.spin}deg` } as CSSProperties}
              >
                <path className="hero-floral-bud" d={BUD} />
                <path className="hero-floral-bud-leaf" d="M0-2C4-7 10-8 14-4C10 0 4 1 0-2Z" />
              </g>
            </g>
          ))}
        </g>
      </svg>
    </div>
  )
}
