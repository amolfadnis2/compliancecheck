import { getLastReviewedLabel, type AssessmentType } from '@/lib/constants/assessment-types'
import { WHY_US_HEADING, whyUsItems, whyUsLinks } from '@/lib/content/why-us'

/**
 * "Why not just ask my CA or ChatGPT?" block. With a `type` it is the version
 * for that assessment's page, which is light in both themes; without one it is
 * the homepage version, which follows the site theme.
 */
export function WhyChooseUs({ type, containerClassName }: { type?: AssessmentType; containerClassName?: string }) {
  const dark = (classes: string) => (type ? '' : ` ${classes}`)
  const strong = `text-gray-900${dark('dark:text-white')}`
  const muted = `text-gray-600${dark('dark:text-gray-400')}`

  return (
    <section
      aria-labelledby="why-us-heading"
      className={`py-16 ${type ? 'bg-white' : 'bg-gray-50 dark:bg-gray-800'}`}
    >
      <div className={containerClassName ?? 'max-w-7xl mx-auto px-6'}>
        <h2 id="why-us-heading" className={`mb-8 text-center text-3xl font-bold ${strong}`}>
          {WHY_US_HEADING}
        </h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {whyUsItems(type).map((item) => (
            <div
              key={item.title}
              className={`rounded-xl border border-gray-200 bg-white p-6${dark('dark:border-gray-700 dark:bg-gray-900')}`}
            >
              <h3 className={`font-semibold ${strong}`}>{item.title}</h3>
              <p className={`mt-2 text-sm ${muted}`}>{item.body}</p>
            </div>
          ))}
        </div>
        <div className={`mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm ${muted}`}>
          {type ? (
            <span>Content last reviewed {getLastReviewedLabel(type)}</span>
          ) : (
            <span>Built and maintained by a solo founder in Pune.</span>
          )}
          {whyUsLinks(type).map((link) => (
            <a
              key={link.href}
              href={link.href}
              {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className={`font-medium text-blue-700 underline hover:no-underline${dark('dark:text-blue-400')}`}
            >
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}
