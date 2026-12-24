'use client'

import type { ReactNode } from 'react'
import { Monitor, Smartphone, Tablet } from 'lucide-react'
import { PromoHero, type PromoHeroSlide } from '@/components/PromoHero'
import type { HeroConfig } from '@/lib/hero-shared'
import type { DeviceMode } from './hero-client'

/** Shared button-style classes for the <label><input type="file" /></label> pickers. */
export const labelButtonClass =
  'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[#E6DAC4] bg-white px-2.5 text-[11px] font-semibold text-[#5E121B] shadow-xs transition-colors hover:bg-[#FAF6EE]'

export function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string
  hint?: string
  required?: boolean
  children: ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1 text-xs font-semibold text-[#3D0D14]">
        <span>{label}</span>
        {required && (
          <span className="text-red-600" aria-hidden="true">
            *
          </span>
        )}
      </div>
      {children}
      {hint && <p className="text-[11px] leading-snug text-[#7A5C38]">{hint}</p>}
    </div>
  )
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T
  options: Array<{ value: T; label: string }>
  onChange: (value: T) => void
  ariaLabel: string
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex gap-1 rounded-xl border border-[#E6DAC4] bg-[#FAF8F6] p-1"
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`flex-1 cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              active
                ? 'bg-[#5C0A1B] text-white shadow-xs'
                : 'text-[#5C4D52] hover:bg-white'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

export function UploadProgress({ label, percent }: { label: string; percent: number }) {
  const safe = Math.max(0, Math.min(100, Math.round(percent)))
  return (
    <div className="space-y-1" role="status" aria-live="polite">
      <div className="flex items-center justify-between text-[11px] font-medium text-[#7A5C38]">
        <span>{label}</span>
        <span>{safe}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E6DAC4]">
        <div
          className="h-full rounded-full bg-[#5C0A1B] transition-[width] duration-150"
          style={{ width: `${safe}%` }}
        />
      </div>
    </div>
  )
}

const DEVICE_OPTIONS: Array<{
  value: DeviceMode
  label: string
  Icon: typeof Monitor
}> = [
  { value: 'desktop', label: 'Desktop', Icon: Monitor },
  { value: 'tablet', label: 'Tablet', Icon: Tablet },
  { value: 'mobile', label: 'Mobile', Icon: Smartphone },
]

export function DeviceToggle({
  value,
  onChange,
}: {
  value: DeviceMode
  onChange: (value: DeviceMode) => void
}) {
  return (
    <div
      role="group"
      aria-label="Preview device size"
      className="inline-flex gap-1 rounded-xl border border-[#E6DAC4] bg-[#FAF8F6] p-1"
    >
      {DEVICE_OPTIONS.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
              active
                ? 'bg-[#5C0A1B] text-white shadow-xs'
                : 'text-[#5C4D52] hover:bg-white'
            }`}
          >
            <option.Icon className="h-3.5 w-3.5" />
            <span>{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}

const FRAME_WIDTH: Record<DeviceMode, string> = {
  desktop: 'w-[920px]',
  tablet: 'w-[768px]',
  mobile: 'w-[390px]',
}

/**
 * Renders the real <PromoHero /> with the draft config so the admin preview
 * uses the exact same markup, animations and typography as the live homepage.
 * The frame is fixed-width per device and scrolls horizontally if needed.
 */
export function HeroPreviewFrame({
  hero,
  slides,
  device,
  focusSlideId,
  autoPlay = false,
}: {
  hero: HeroConfig
  slides: PromoHeroSlide[]
  device: DeviceMode
  focusSlideId?: string
  autoPlay?: boolean
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[#E6DAC4] bg-[#120A0D] p-2 sm:p-3">
      <div className="flex w-max min-w-full justify-center">
        <div className={`shrink-0 overflow-hidden rounded-lg shadow-2xl ${FRAME_WIDTH[device]}`}>
          {slides.length > 0 ? (
            <PromoHero
              slides={slides}
              hero={hero}
              viewportMode={device}
              focusSlideId={focusSlideId}
              disableNavigation
              autoPlay={autoPlay}
              ariaLabel="Hero live preview"
            />
          ) : (
            <div className="flex min-h-[320px] items-center justify-center px-6 text-center text-sm text-[#FAF6EE]/80">
              Add at least one slide to see the hero preview.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
