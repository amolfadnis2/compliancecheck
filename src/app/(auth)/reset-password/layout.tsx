import type { Metadata } from 'next'
import { absoluteUrl } from '@/lib/seo/site'

// Self-referencing canonical; robots (noindex) comes from the parent layout.
export const metadata: Metadata = {
  alternates: { canonical: absoluteUrl('/reset-password') },
}

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children
}
