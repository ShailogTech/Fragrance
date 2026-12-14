import { Fragment, type CSSProperties } from 'react'

/**
 * Hero headline where every letter carries its own bloom.
 * Each glyph is an inline-block span filled with a floral motif via
 * background-clip: text, so the flower lives strictly inside the letter.
 * A thin ivory text-stroke keeps the type legible over the moving film.
 * Letters unfurl in reading order with a staggered bloom animation.
 */

const LINES = ['A Fragrance', 'for Every', 'Sacred Moment']

type Letter = { char: string; index: number }

let cursor = 0
const letterLines: Letter[][][] = LINES.map((line) =>
  line.split(' ').map((word) =>
    Array.from(word).map((char) => ({ char, index: cursor++ })),
  ),
)

const tones = ['gold', 'blush', 'ivory'] as const

export function HeroBloomingTitle() {
  return (
    <h1
      className="relative text-[2.375rem] sm:text-[3.625rem] lg:text-[68px] font-semibold leading-[1.08] tracking-[-0.02em]"
      style={{ fontFamily: 'var(--font-cormorant), Georgia, serif' }}
    >
      <span className="sr-only">A Fragrance for Every Sacred Moment</span>

      <span aria-hidden="true">
        {letterLines.map((words, lineIndex) => (
          <span key={LINES[lineIndex]} className="hero-title-line">
            {words.map((letters, wordIndex) => (
              <Fragment key={letters[0].index}>
                {wordIndex > 0 ? ' ' : null}
                <span className="hero-word">
                  {letters.map(({ char, index }) => (
                    <span
                      key={index}
                      className={`hero-letter hero-letter--${tones[index % tones.length]}`}
                      style={{ animationDelay: `${(index * 0.04).toFixed(3)}s` } as CSSProperties}
                    >
                      {char}
                    </span>
                  ))}
                </span>
              </Fragment>
            ))}
          </span>
        ))}
      </span>
    </h1>
  )
}
