import type { Metadata } from 'next'
import { DEFAULT_OPEN_GRAPH } from '@/lib/seo/site'

export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: 'Statutory Health Check | PF, ESI, PT, Gratuity & Bonus Compliance | ComplianceCheck',
  description: '12 yes/no questions, about 5 minutes: PF, ESI, Professional Tax, Gratuity & Bonus compliance. Get an instant compliance score and action items.',
  alternates: {
    canonical: 'https://compliancecheck.co.in/assessment/statutory-health',
  },
  openGraph: {
    ...DEFAULT_OPEN_GRAPH,
    title: 'Statutory Health Check | ComplianceCheck',
    description: '5-minute compliance check for Indian SMEs: 12 yes/no questions on PF, ESI, PT, Gratuity & Bonus.',
    type: 'website',
    url: 'https://compliancecheck.co.in/assessment/statutory-health',
    siteName: 'ComplianceCheck',
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
