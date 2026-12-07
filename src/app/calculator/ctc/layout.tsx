import type { Metadata } from 'next'
import { DEFAULT_OPEN_GRAPH } from '@/lib/seo/site'
import { CalculatorGuide } from '@/components/site/CalculatorGuide'
import { JsonLd } from '@/lib/seo/JsonLd'
import { calculatorSchema } from '@/lib/seo/schema'

const TITLE = 'CTC Calculator India: CTC to In-Hand Salary (Free)'
const DESCRIPTION =
  'Free CTC calculator: see in-hand salary after PF, ESI, professional tax and TDS, with examples for 21,000 and 25,000 CTC. Labour Code 50% wage rule built in.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: 'https://compliancecheck.co.in/calculator/ctc',
  },
  openGraph: {
    ...DEFAULT_OPEN_GRAPH,
    title: TITLE,
    description: DESCRIPTION,
    type: 'website',
    url: 'https://compliancecheck.co.in/calculator/ctc',
    siteName: 'ComplianceCheck',
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd data={calculatorSchema({ name: 'CTC to In-Hand Salary Calculator', path: '/calculator/ctc', description: DESCRIPTION })} />
      {children}
      <CalculatorGuide id="ctc" />
    </>
  )
}
