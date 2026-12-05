import type { Metadata } from 'next'
import { absoluteUrl } from '@/lib/seo/site'

// Self-referencing canonical (otherwise the parent's canonical, or none, applies).
export function generateMetadata({ params }: { params: { n: string } }): Metadata {
  return { alternates: { canonical: absoluteUrl(`/assessment/auto-dealer/phase/${encodeURIComponent(params.n)}`) } }
}

export default function AutoDealerPhaseLayout({ children }: { children: React.ReactNode }) {
  return children
}
