'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { useToast } from '@/hooks/use-toast'

const Toaster = dynamic(() => import('@/components/ui/toaster').then((m) => m.Toaster), { ssr: false })

/** Loads the toast UI with the first message; most visits never show one. */
export function LazyToaster() {
  const { toasts } = useToast()
  const [needed, setNeeded] = useState(false)
  if (toasts.length > 0 && !needed) setNeeded(true)
  return needed ? <Toaster /> : null
}
