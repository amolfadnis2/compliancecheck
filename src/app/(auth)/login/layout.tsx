import type { Metadata } from 'next'
import { absoluteUrl } from '@/lib/seo/site'

// Self-referencing canonical; robots (noindex) comes from the parent layout.
export const metadata: Metadata = {
  alternates: { canonical: absoluteUrl('/login') },
}

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children
}
