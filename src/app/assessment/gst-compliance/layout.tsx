import type { Metadata } from 'next'
import { DEFAULT_OPEN_GRAPH } from '@/lib/seo/site'

export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: 'GST Compliance Health Check | Registration, ITC, Returns | ComplianceCheck',
  description: 'Check your GST process: registration, invoicing, e-invoice, ITC and IMS reconciliation, reverse charge, return filing and notices. Score and action plan.',
  alternates: {
    canonical: 'https://compliancecheck.co.in/assessment/gst-compliance',
  },
  openGraph: {
    ...DEFAULT_OPEN_GRAPH,
    title: 'GST Compliance Health Check | ComplianceCheck',
    description: 'Where is your GST process exposed? A guided health check with a score and a prioritised fix list.',
    type: 'website',
    url: 'https://compliancecheck.co.in/assessment/gst-compliance',
    siteName: 'ComplianceCheck',
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
