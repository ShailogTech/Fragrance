import { SHIPPING_EXPRESS, SHIPPING_STANDARD } from '@/lib/constants'

/** The costs and rules people otherwise only meet in the cart. */
export function OrderFacts({ minOrder, className = '' }: { minOrder: number; className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-x-5 gap-y-1 text-[13px] leading-snug text-[#5A3A1E] ${className}`}>
      <li>
        Minimum order <strong className="font-semibold text-[#3D0D14]">₹{minOrder}</strong>, any mix
      </li>
      <li>
        Delivery <strong className="font-semibold text-[#3D0D14]">₹{SHIPPING_STANDARD}</strong>, express ₹
        {SHIPPING_EXPRESS}
      </li>
      <li>Prepaid only, no cash on delivery</li>
    </ul>
  )
}
