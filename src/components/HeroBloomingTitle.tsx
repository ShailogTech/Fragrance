import { Fragment, type CSSProperties } from 'react'

/**
 * Hero headline in an editorial italic serif (Playfair Display Italic,
 * already loaded in layout.tsx) with a floral bloom living inside each
 * glyph. Every letter is its own span; a three-layer SVG rosette is
 * clipped to that glyph with background-clip: text, and the petal rings
 * unfurl in sequence, staggered letter by letter.
 */

const LINES = ['A Fragrance', 'for Every', 'Sacred Moment']

type Letter = { char: string; index: number }

let cursor = 0
const letterLines: Letter[][][] = LINES.map((line) =>
  line.split(' ').map((word) =>
    Array.from(word).map((char) => ({ char, index: cursor++ })),
  ),
)

export function HeroBloomingTitle() {
  return (
    <h1
      className="relative text-[2.625rem] sm:text-[3.375rem] lg:text-[84px] font-semibold italic leading-[1.06] tracking-[-0.005em]"
      style={{ fontFamily: 'var(--font-display), "Playfair Display", Georgia, serif' }}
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
                      className="hero-letter"
                      style={{
                        animationDelay: `${(index * 0.05).toFixed(3)}s`,
                        backgroundPosition: `${46 + ((index * 7) % 9)}% ${44 + ((index * 11) % 11)}%`,
                      } as CSSProperties}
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

