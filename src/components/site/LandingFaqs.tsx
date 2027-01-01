import type { AssessmentType } from '@/lib/constants/assessment-types'
import { getAssessmentMeta } from '@/lib/seo/assessment-meta'

/**
 * Visible FAQs on the assessment landing pages. Same source as the FAQPage
 * JSON-LD that <LandingSchema> already sends, so no extra schema here.
 */
export function LandingFaqs({ type, containerClassName }: { type: AssessmentType; containerClassName?: string }) {
  return (
    <section aria-labelledby="landing-faqs" className="bg-white py-16">
      <div className={containerClassName}>
        <h2 id="landing-faqs" className="mb-8 text-center text-3xl font-bold text-gray-900">
          Frequently asked questions
        </h2>
        <dl className="mx-auto max-w-3xl space-y-6">
          {getAssessmentMeta(type).faqs.map((faq) => (
            <div key={faq.question}>
              <dt className="font-semibold text-gray-900">{faq.question}</dt>
              <dd className="mt-1 text-gray-600">{faq.answer}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
