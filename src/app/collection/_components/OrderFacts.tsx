import { DELIVERY_NOTE } from '@/lib/delivery'

export function OrderFacts({ className = '' }: { className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-x-5 gap-y-1 text-[13px] leading-snug text-[#5A3A1E] ${className}`}>
      <li>{DELIVERY_NOTE}</li>
      <li>No minimum order · Prepaid only, no cash on delivery</li>
    </ul>
  )
}
