'use client'

const ANNOUNCEMENTS = [
  { text: 'SACRED TEMPLE ORIGINS · SINCE 1948', badge: true },
  { text: 'MADE FROM RECYCLED TEMPLE FLOWERS', badge: false },
  { text: '100% CHARCOAL FREE & HANDCRAFTED', badge: false },
  { text: 'FREE SHIPPING ON ORDERS ABOVE ₹499', badge: false },
  { text: 'CUSTOMIZABLE POOJA COMBOS AVAILABLE', badge: false },
]

function LotusSeparator() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
      className="mx-6 sm:mx-8 shrink-0 text-[#FFE4C1]/85"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M7 0.5C7.65 2.55 8.55 3.65 10.2 3.8C9.35 5.15 9.35 6.45 10.2 7.8C8.55 7.95 7.65 9.05 7 11.1C6.35 9.05 5.45 7.95 3.8 7.8C4.65 6.45 4.65 5.15 3.8 3.8C5.45 3.65 6.35 2.55 7 0.5Z"
        fill="currentColor"
      />
      <circle cx="7" cy="5.8" r="1.15" fill="#941734" />
    </svg>
  )
}

function AnnouncementTrack() {
  return (
    <div className="flex items-center shrink-0">
      {ANNOUNCEMENTS.map((item, idx) => (
        <div key={idx} className="flex items-center shrink-0 whitespace-nowrap">
          {item.badge ? (
            <span className="px-2.5 py-0.5 rounded-md bg-black/35 text-white text-[11px] sm:text-xs font-medium tracking-[0.08em] uppercase">
              {item.text}
            </span>
          ) : (
            <span className="text-[11px] sm:text-xs font-medium tracking-[0.06em] uppercase text-[#FFE4C1]">
              {item.text}
            </span>
          )}
          <LotusSeparator />
        </div>
      ))}
    </div>
  )
}

export function AnnouncementBar() {
  return (
    <div
      role="region"
      aria-label="Store announcements"
      className="w-full overflow-hidden bg-[#821329] text-[#FFE4C1] py-2 border-b border-[#B88A3B]/30"
    >
      <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
        <AnnouncementTrack />
        <AnnouncementTrack />
      </div>
    </div>
  )
}
