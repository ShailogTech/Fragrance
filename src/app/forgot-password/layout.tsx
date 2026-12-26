import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Forgot password', robots: { index: false }, referrer: 'no-referrer' }

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
