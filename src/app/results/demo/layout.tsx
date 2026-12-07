import type { Metadata } from 'next'
import { absoluteUrl } from '@/lib/seo/site'

export const metadata: Metadata = {
  title: 'Sample Results | ComplianceCheck',
  robots: { index: false, follow: false },
  alternates: { canonical: absoluteUrl('/results/demo') },
}

export default function DemoResultsLayout({ children }: { children: React.ReactNode }) {
  return children
}
