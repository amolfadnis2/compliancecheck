import type { Metadata } from 'next'
import { DEFAULT_OPEN_GRAPH } from '@/lib/seo/site'

export const metadata: Metadata = {
  title: 'How It Works | Compliance Assessment Process | ComplianceCheck',
  description: 'Tell us about your business, answer yes/no questions, say where to send your report, see a free summary, then pay only for the full report and PDF.',
  keywords: [
    'compliance assessment process',
    'how compliance check works',
    'Indian business compliance',
    'EPF ESI compliance assessment',
    'labour code readiness',
    'DPDP compliance check',
    'POSH Act compliance',
    'statutory compliance India',
    'SME compliance tool'
  ],
  openGraph: {
    ...DEFAULT_OPEN_GRAPH,
    title: 'How ComplianceCheck Works | Step by Step',
    description: 'Business details, yes/no questions, where to send your report, a free summary, then the full report and PDF if you want it. Most take 5 to 15 minutes.',
    type: 'website',
    url: 'https://compliancecheck.co.in/how-it-works',
    siteName: 'ComplianceCheck',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'How ComplianceCheck Works',
    description: 'Answer yes/no questions, see a free summary, then pay only for the full report and PDF.',
    images: ['/og-image.png'],
  },
  alternates: {
    canonical: 'https://compliancecheck.co.in/how-it-works',
  },
}

export default function HowItWorksLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
