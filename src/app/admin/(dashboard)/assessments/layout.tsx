import type { Metadata } from 'next'
import { absoluteUrl } from '@/lib/seo/site'

// Self-referencing canonical; robots (noindex) comes from admin/layout.tsx.
export const metadata: Metadata = {
  alternates: { canonical: absoluteUrl('/admin/assessments') },
}

export default function AdminAssessmentsLayout({ children }: { children: React.ReactNode }) {
  return children
}
