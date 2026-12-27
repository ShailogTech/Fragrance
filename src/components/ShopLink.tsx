'use client'

import NextLink, { useLinkStatus } from 'next/link'
import { forwardRef, type ComponentProps } from 'react'
import { createPortal } from 'react-dom'

/** Show feedback only while this actual Next navigation is pending; instant
 * prefetched routes do not flash a loader, and the current page stays usable. */
function PendingNavigation() {
  const { pending } = useLinkStatus()
  if (!pending || typeof document === 'undefined') return null
  return createPortal(
    <div className="shri-nav-progress" role="status" aria-live="polite">
      <span className="shri-nav-progress-line" aria-hidden="true" />
      <span className="shri-nav-progress-badge">
        <span className="h-4 w-4 shrink-0 rounded-full border-2 border-[#D9C7A8] border-t-[#5E121B] motion-safe:animate-spin" aria-hidden="true" />
        Loading page…
      </span>
    </div>,
    document.body,
  )
}

const ShopLink = forwardRef<HTMLAnchorElement, ComponentProps<typeof NextLink>>(
  function ShopLink({ children, ...props }, ref) {
    return <NextLink {...props} ref={ref}>{children}<PendingNavigation /></NextLink>
  },
)
export default ShopLink
