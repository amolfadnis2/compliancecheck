import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { PENALTIES_CHECKED_ON, PENALTY_RULES } from '@/lib/calculators/penalty-exposure/rules'
import {
  EPF_SCHEME_2026,
  ESI_REGULATIONS_2026,
  INTEREST_NOTIFICATION,
} from '@/lib/calculators/penalty-exposure/late-payment'
import { formatReviewDate } from '@/lib/constants/assessment-types'
import { Footer } from '@/components/site/footer'
import { PenaltyList } from '../components/PenaltyList'

export const metadata: Metadata = {
  title: 'Where each penalty figure comes from',
  description:
    'The penalties in our compliance penalty calculator, with the section of the law, a link to the official text and the date we checked it.',
  alternates: {
    canonical: '/calculators/compliance-penalty-calculator/methodology',
  },
}

const h2 = 'text-xl font-bold text-gray-900 dark:text-white'
const para = 'mt-3 text-gray-700 dark:text-gray-300'
const link = 'text-blue-700 underline underline-offset-2 dark:text-blue-400'

export default function MethodologyPage() {
  const inForce = PENALTY_RULES.filter((r) => !r.startsOn)
  const upcoming = PENALTY_RULES.filter((r) => r.startsOn)

  return (
    <div className="min-h-screen bg-white dark:bg-gray-950">
      <div className="mx-auto max-w-3xl px-4 py-12">
        <Link href="/calculators/compliance-penalty-calculator" className={`mb-8 inline-flex items-center gap-1.5 text-sm ${link}`}>
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to the calculator
        </Link>

        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Where each penalty figure comes from</h1>
        <p className={para}>
          We last checked these penalties against the law on {formatReviewDate(PENALTIES_CHECKED_ON)}. The calculator picks the ones
          that fit your size and industry. It does not add them up or guess how likely a fine is.
        </p>

        <section className="mt-10">
          <h2 className={h2}>PF and ESIC late payment</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-gray-700 dark:text-gray-300">
            <li>
              Interest: 12% a year, simple interest. Code on Social Security 2020, Section 127, and{' '}
              <a href={INTEREST_NOTIFICATION} target="_blank" rel="noopener noreferrer" className={link}>notification S.O. 2698(E) of 29 May 2026</a>.
            </li>
            <li>
              PF damages: 0.25%, 0.5% or 1% of the arrears a month, depending on the delay.{' '}
              <a href={EPF_SCHEME_2026} target="_blank" rel="noopener noreferrer" className={link}>EPF Scheme 2026, paragraph 23</a>.
              The same rates apply to defaults from 14 June 2024.
            </li>
            <li>
              ESIC damages: 1% of the contribution a month.{' '}
              <a href={ESI_REGULATIONS_2026} target="_blank" rel="noopener noreferrer" className={link}>ESI (General) Regulations 2026, regulation 22</a>.
            </li>
            <li>For older dues we use the earlier scale of 5%, 10%, 15% or 25% a year. Confirm those with the PF or ESIC office.</li>
            <li>We count part months by the day. The PF or ESIC office may count them differently.</li>
          </ul>
        </section>

        <section className="mt-10">
          <h2 className={h2}>Penalties in force today</h2>
          <p className={`${para} mb-4`}>
            We show an amount only after reading it in an official copy of the law. For PF, ESIC, gratuity, workplace safety and
            standing orders we have not done that yet, so we name the section instead.
          </p>
          <PenaltyList rules={inForce} />
        </section>

        <section className="mt-10">
          <h2 className={h2}>DPDP Act: starts 13 May 2027</h2>
          <p className={`${para} mb-4`}>These duties have not started yet, so these fines cannot be charged for them today.</p>
          <PenaltyList rules={upcoming} />
        </section>

        <section className="mt-10">
          <h2 className={h2}>What this does not cover</h2>
          <p className={para}>
            State laws such as Professional Tax, Shops and Establishments and Labour Welfare Fund, income tax, environment rules and
            sector regulators. This is general information, not legal advice. Found a mistake? Email{' '}
            <a href="mailto:contact@compliancecheck.co.in" className={link}>contact@compliancecheck.co.in</a>.
          </p>
        </section>
      </div>
      <Footer />
    </div>
  )
}
