'use client'

import NextLink, { useLinkStatus } from 'next/link'
import { forwardRef, useEffect, useRef, type ComponentProps } from 'react'

/** Next's actual pending state supplements the centralized click/history
 * indicator. It never adds another loader or waits before navigation. */
function PendingNavigation() {
  const {pending}=useLinkStatus()
  const hadPending=useRef(false)
  useEffect(()=>{
    if(pending){hadPending.current=true;window.dispatchEvent(new Event('shri:navigation-pending'))}
    else if(hadPending.current){hadPending.current=false;window.dispatchEvent(new Event('shri:navigation-settled'))}
  },[pending])
  return null
}
const ShopLink=forwardRef<HTMLAnchorElement,ComponentProps<typeof NextLink>>(function ShopLink({children,...props},ref){return <NextLink {...props} data-shri-link ref={ref}>{children}<PendingNavigation/></NextLink>})
export default ShopLink
