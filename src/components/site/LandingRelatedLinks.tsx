/**
 * "Related guides & calculators" block for the assessment landing pages:
 * each landing page links back to the 3 pieces of content that feed it most
 * search traffic (from the 90-day GSC analysis in seo/gsc-analysis.md).
 */

import Link from 'next/link'
import { ASSESSMENT_TYPES, type AssessmentType } from '@/lib/constants/assessment-types'

type RelatedLink = { href: string; label: string }

export const LANDING_RELATED_LINKS: Record<AssessmentType, RelatedLink[]> = {
  [ASSESSMENT_TYPES.POSH]: [
    { href: '/blog/the-external-member-who-qualifies-what-to-pay', label: 'IC external member: eligibility, appointment and fees' },
    { href: '/blog/posh-faq-internal-committee-questions-answered', label: 'POSH FAQ: IC timelines, members and complaints' },
    { href: '/blog/the-posh-inquiry-step-by-step-the-90-day-timeline', label: 'The POSH inquiry, step by step: the 90-day timeline' },
  ],
  [ASSESSMENT_TYPES.LABOUR_CODE]: [
    { href: '/blog/labour-codes-2025-employer-checklist', label: 'Labour Code compliance checklist 2025 (free PDF)' },
    { href: '/calculator/gratuity', label: 'Gratuity calculator as per the new Labour Code' },
    { href: '/blog/canteen-creche-and-restroom-thresholds-explained', label: 'Canteen and creche thresholds under the new Labour Code' },
  ],
  [ASSESSMENT_TYPES.DPDP]: [
    { href: '/blog/dpdp-gap-assessment-vs-maturity-model', label: 'DPDP gap assessment vs maturity model (free checklist)' },
    { href: '/blog/dpdp-act-2023-readiness-checklist', label: 'DPDP Act 2023 readiness checklist' },
    { href: '/blog/countdown-to-13-may-2027-the-dpdp-compliance-roadmap', label: 'Countdown to 13 May 2027: the DPDP roadmap' },
  ],
  [ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE]: [
    { href: '/professional-tax', label: 'Professional Tax by state: slabs and due dates' },
    { href: '/blog/professional-tax-state-wise-guide', label: 'Professional Tax in India: state-wise guide' },
    { href: '/calculator/pf-esi-pt', label: 'PF, ESI & Professional Tax calculator' },
  ],
  [ASSESSMENT_TYPES.STATUTORY_HEALTH]: [
    { href: '/calculators/compliance-penalty-calculator', label: 'Penalty calculator: PF, ESIC, FSSAI, DPDP' },
    { href: '/blog/employee-records-what-to-keep-and-for-how-long', label: 'Employee record retention periods in India' },
    { href: '/calculator/ctc', label: 'CTC to in-hand salary calculator' },
  ],
  [ASSESSMENT_TYPES.FOOD_BUSINESS]: [
    { href: '/blog/fssai-license-2026-food-business-guide', label: 'FSSAI licence 2026: the food business guide' },
    { href: '/blog/fssai-penalties-improvement-notices-and-product-recalls', label: 'FSSAI penalties, improvement notices and recalls' },
    { href: '/blog/the-complete-compliance-checklist-for-restaurants-and-qsrs-in-india', label: 'Restaurant and QSR compliance checklist' },
  ],
  [ASSESSMENT_TYPES.GST_COMPLIANCE]: [
    { href: '/calculator/gst-late-fee', label: 'GST late fee and interest calculator' },
    { href: '/calculator/gst-registration', label: 'GST registration and composition limit checker' },
    { href: '/blog/gst-registration-thresholds-for-small-businesses', label: 'GST registration thresholds for small businesses' },
  ],
  [ASSESSMENT_TYPES.AUTO_DEALER]: [
    { href: '/blog/misp-rules-what-dealers-can-and-cannot-do-when-selling-insurance', label: 'MISP in insurance: full form, meaning and IRDAI guidelines' },
    { href: '/blog/dealer-trade-certificate-and-cmvr-obligations', label: 'Dealer trade certificate and CMVR obligations' },
    { href: '/blog/the-complete-compliance-checklist-for-auto-dealerships-in-india', label: 'Auto dealership compliance checklist' },
  ],
}

export function LandingRelatedLinks({ type, containerClassName }: { type: AssessmentType; containerClassName?: string }) {
  const links = LANDING_RELATED_LINKS[type]
  return (
    <section aria-labelledby="landing-related" className="bg-white py-12">
      <div className={containerClassName}>
        <h2 id="landing-related" className="mb-4 text-2xl font-bold text-gray-900">
          Free guides and calculators
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="block h-full rounded-lg border border-gray-200 p-4 font-medium text-gray-900 hover:border-gray-400">
                {l.label} →
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
