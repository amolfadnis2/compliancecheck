import type { Metadata } from 'next'
import { absoluteUrl } from '@/lib/seo/site'

// Self-referencing canonical; robots (noindex) comes from the parent layout.
export const metadata: Metadata = {
  alternates: { canonical: absoluteUrl('/forgot-password') },
}

export default function ForgotPasswordLayout({ children }: { children: React.ReactNode }) {
  return children
}
