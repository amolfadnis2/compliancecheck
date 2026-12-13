import type { Metadata } from 'next'
import { DEFAULT_OPEN_GRAPH } from '@/lib/seo/site'
import { CalculatorGuide } from '@/components/site/CalculatorGuide'
import { JsonLd } from '@/lib/seo/JsonLd'
import { calculatorSchema } from '@/lib/seo/schema'

const TITLE = 'GST Registration Limit Checker 2026: State-wise Threshold & Composition'
const DESCRIPTION =
  'Check if you need GST registration in your state (Rs 40 lakh / 20 lakh / 10 lakh), composition eligibility, e-invoice and GSTR-9 applicability. Free, no signup.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: 'https://compliancecheck.co.in/calculator/gst-registration',
  },
  openGraph: {
    ...DEFAULT_OPEN_GRAPH,
    title: TITLE,
    description: DESCRIPTION,
    type: 'website',
    url: 'https://compliancecheck.co.in/calculator/gst-registration',
    siteName: 'ComplianceCheck',
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd
        data={calculatorSchema({
          name: 'GST Registration and Composition Checker',
          path: '/calculator/gst-registration',
          description: DESCRIPTION,
          inLanguage: ['en-IN'],
        })}
      />
      {children}
      <CalculatorGuide id="gst-registration" />
    </>
  )
}
