import type { Metadata } from 'next'
import { absoluteUrl } from '@/lib/seo/site'

// Self-referencing canonical (otherwise the parent's canonical, or none, applies).
export function generateMetadata({ params }: { params: { id: string } }): Metadata {
  return { alternates: { canonical: absoluteUrl(`/assessment/auto-dealer/results/${encodeURIComponent(params.id)}`) } }
}

export default function AutoDealerResultsLayout({ children }: { children: React.ReactNode }) {
  return children
}
