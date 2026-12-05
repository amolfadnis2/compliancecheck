import type { Metadata } from 'next'
import { absoluteUrl } from '@/lib/seo/site'

// Self-referencing canonical; robots (noindex) comes from the parent layout.
export const metadata: Metadata = {
  alternates: { canonical: absoluteUrl('/admin/login') },
}

export default function AdminLoginLayout({ children }: { children: React.ReactNode }) {
  return children
}
