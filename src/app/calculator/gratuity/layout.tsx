import type { Metadata } from 'next'
import { DEFAULT_OPEN_GRAPH } from '@/lib/seo/site'
import { CalculatorGuide } from '@/components/site/CalculatorGuide'
import { JsonLd } from '@/lib/seo/JsonLd'
import { calculatorSchema } from '@/lib/seo/schema'

// "gratuity calculator as per new labour code" is the page's biggest query
// (536 impressions, position 8.9 in the 90-day GSC export) — lead with it.
const TITLE = 'Gratuity Calculator as per New Labour Code 2025 (India)'
const DESCRIPTION =
  'Free gratuity calculator: enter date of joining and exit date. Covers the 5-year rule, fixed-term 1-year rule, 15/26 formula and Rs 20 lakh cap. No signup.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: 'https://compliancecheck.co.in/calculator/gratuity',
  },
  openGraph: {
    ...DEFAULT_OPEN_GRAPH,
    title: TITLE,
    description: DESCRIPTION,
    type: 'website',
    url: 'https://compliancecheck.co.in/calculator/gratuity',
    siteName: 'ComplianceCheck',
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd
        data={calculatorSchema({
          name: 'Gratuity Calculator (New Labour Code 2025)',
          path: '/calculator/gratuity',
          description: DESCRIPTION,
          inLanguage: ['en-IN', 'hi-IN'],
        })}
      />
      {children}
      <CalculatorGuide id="gratuity" />
    </>
  )
}
