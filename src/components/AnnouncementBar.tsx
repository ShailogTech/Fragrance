import { MIN_ORDER_VALUE, SHIPPING_EXPRESS, SHIPPING_STANDARD } from '@/lib/constants'

/** Order rules that apply store-wide. Keep it to facts from the shop settings. */
export function AnnouncementBar({ minOrder = MIN_ORDER_VALUE }: { minOrder?: number }) {
  return (
    <p className="border-b border-[#B88A3B]/30 bg-[#821329] px-4 py-2 text-center text-xs font-medium leading-snug text-[#FFE4C1] sm:text-[13px]">
      Minimum order ₹{minOrder}. Delivery ₹{SHIPPING_STANDARD}, express ₹{SHIPPING_EXPRESS}. Prepaid orders only.
    </p>
  )
}
