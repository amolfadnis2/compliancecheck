import type { Metadata } from 'next'
import { absoluteUrl } from '@/lib/seo/site'

// Self-referencing canonical; robots (noindex) comes from the parent layout.
export const metadata: Metadata = {
  alternates: { canonical: absoluteUrl('/register') },
}

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children
}
