import type { Metadata } from 'next'
import { DEFAULT_OPEN_GRAPH } from '@/lib/seo/site'
import { CalculatorGuide } from '@/components/site/CalculatorGuide'
import { JsonLd } from '@/lib/seo/JsonLd'
import { calculatorSchema } from '@/lib/seo/schema'

const TITLE = 'GST Calculator India: Add or Remove GST (GST 2.0 Rates)'
const DESCRIPTION =
  'Free GST calculator with GST 2.0 rates (5%, 18%, 40%). Add or remove GST, with the CGST + SGST or IGST split. No signup.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: 'https://compliancecheck.co.in/calculator/gst',
  },
  openGraph: {
    ...DEFAULT_OPEN_GRAPH,
    title: TITLE,
    description: DESCRIPTION,
    type: 'website',
    url: 'https://compliancecheck.co.in/calculator/gst',
    siteName: 'ComplianceCheck',
  },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd
        data={calculatorSchema({
          name: 'GST Calculator (GST 2.0 rates)',
          path: '/calculator/gst',
          description: DESCRIPTION,
          inLanguage: ['en-IN'],
        })}
      />
      {children}
      <CalculatorGuide id="gst" />
    </>
  )
}
