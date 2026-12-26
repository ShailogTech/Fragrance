'use client'

import { Minus, Plus } from 'lucide-react'

interface QuantityStepperProps {
  value: number
  max: number
  min?: number
  label: string
  onChange: (next: number) => void
  className?: string
}

export function QuantityStepper({ value, max, min = 1, label, onChange, className = '' }: QuantityStepperProps) {
  const button =
    'flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center text-[#5E121B] hover:bg-[#F4EBDC] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#5E121B] disabled:cursor-not-allowed disabled:text-[#5E121B]/35'
  return (
    <div
      role="group"
      aria-label={`Quantity of ${label}`}
      className={`flex items-center justify-between overflow-hidden rounded-lg border border-[#8A6A3B] bg-white ${className}`}
    >
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label={min === 0 && value === 1 ? `Remove ${label} from bag` : `One less ${label}`}
        className={button}
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>
      <span className="min-w-8 text-center text-sm font-bold tabular-nums text-[#3D0D14]" aria-live="polite">
        <span className="sr-only">Quantity </span>
        {value}
      </span>
      <button
        type="button"
        data-more
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label={value >= max ? `No more ${label} in stock` : `One more ${label}`}
        className={button}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}
