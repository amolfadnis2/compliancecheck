import type { Metadata } from 'next'
import { DEFAULT_OPEN_GRAPH } from '@/lib/seo/site'
import { CalculatorGuide } from '@/components/site/CalculatorGuide'
import { JsonLd } from '@/lib/seo/JsonLd'
import { calculatorSchema } from '@/lib/seo/schema'

const TITLE = 'GST Late Fee Calculator 2026: GSTR-3B, GSTR-1, GSTR-9 + 18% Interest'
const DESCRIPTION =
  'Free GST late fee and interest calculator: turnover-based caps for GSTR-3B, GSTR-1, GSTR-4 and GSTR-9, 18% interest under Section 50 and the 3-year time-bar.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: 'https://compliancecheck.co.in/calculator/gst-late-fee',
  },
  openGraph: {
    ...DEFAULT_OPEN_GRAPH,
    title: TITLE,
    description: DESCRIPTION,
    type: 'website',
    url: 'https://compliancecheck.co.in/calculator/gst-late-fee',
    siteName: 'ComplianceCheck',
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd
        data={calculatorSchema({
          name: 'GST Late Fee and Interest Calculator',
          path: '/calculator/gst-late-fee',
          description: DESCRIPTION,
          inLanguage: ['en-IN'],
        })}
      />
      {children}
      <CalculatorGuide id="gst-late-fee" />
    </>
  )
}
