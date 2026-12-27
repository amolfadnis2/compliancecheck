import { readFileSync } from 'fs'
import path from 'path'
import { describe, it, expect } from 'vitest'
import { ASSESSMENT_PRICES, ASSESSMENT_TYPES, type AssessmentType } from '@/lib/constants/assessment-types'
import { formatPrice } from '@/lib/constants/india'
import { getAssessmentMeta } from '@/lib/seo/assessment-meta'
import { LAW_LINE, landingDescription, lowestReportPriceINR, whyUsItems, whyUsLinks } from '@/lib/content/why-us'
import { getRelevantQuestions } from '@/lib/assessments/dpdp-questions'
import { HOME_FAQS } from '@/lib/content/home-faq'
import { GET as llmsTxt } from '@/app/llms.txt/route'

const T = ASSESSMENT_TYPES
const TYPES = Object.values(T)
const src = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8')
const inOrder = (text: string, parts: string[]) => {
  const at = parts.map((p) => text.indexOf(p))
  expect(at.every((i) => i >= 0), `missing: ${parts.filter((_, i) => at[i] < 0)}`).toBe(true)
  expect(at).toEqual([...at].sort((a, b) => a - b))
}

const CA_LINES: Record<AssessmentType, string> = {
  [T.STATUTORY_HEALTH]: 'Keep them. Many focus on tax and accounts, so use this to see whether PF, ESI, Professional Tax, gratuity and bonus are covered too.',
  [T.LABOUR_CODE]: 'Keep them. Many focus on tax and accounts, so use this to see what the four Labour Codes ask of you as an employer.',
  [T.DPDP]: 'Keep them. Data protection usually sits outside tax and accounts work, so use this to see what still needs an owner.',
  [T.STATE_WISE_COMPLIANCE]: "Keep them. Use this to see which of your state's rules apply, then ask who is handling each one.",
  [T.FOOD_BUSINESS]: 'Keep them. Food, fire and liquor licences usually sit outside tax and accounts work, so use this to see what is missing.',
  [T.POSH]: 'Keep them. The Internal Committee, training and annual report usually sit outside tax and accounts work.',
  [T.AUTO_DEALER]: 'Keep them. Trade certificates, workshop safety and insurance rules usually sit outside tax and accounts work.',
  [T.GST_COMPLIANCE]: 'Keep them. They file your returns; this checks the day-to-day process behind those returns and gives you a fix list to take to them.',
}
const HOME_CA_LINE = 'Keep them. Many focus on tax and accounts, so take them your list of labour, POSH and data-protection gaps.'

describe('why choose us: copy', () => {
  it.each([undefined, ...TYPES])('%s: four items with the approved CA line', (type) => {
    const items = whyUsItems(type)
    expect(items.map((i) => i.title)).toEqual(['Your CA', 'ChatGPT', 'Check us', "What it isn't"])
    expect(items[0].body).toBe(type ? CA_LINES[type] : HOME_CA_LINE)
    expect(items[2].body).toBe(LAW_LINE)
    for (const { body } of items) expect(body).not.toMatch(/Deloitte|EY\b|reviewed by|lawyer appointment/)
  })

  it('links to a sample report wherever one exists, and always to About', () => {
    const hasSample = (type?: AssessmentType) => whyUsLinks(type).some((l) => l.label === 'See a sample report')
    expect(TYPES.filter((t) => !hasSample(t))).toEqual([T.AUTO_DEALER])
    expect(hasSample()).toBe(false)
    for (const type of [undefined, ...TYPES]) expect(whyUsLinks(type).map((l) => l.href)).toContain('/about')
  })

  it('takes the lowest price from the price list', () => {
    expect(lowestReportPriceINR()).toBe(Math.min(...Object.values(ASSESSMENT_PRICES).map((p) => p.amountPaise)) / 100)
  })
})

describe('why choose us: landing pages', () => {
  it.each(TYPES)('%s: Google description fits and carries the live price', (type) => {
    const d = landingDescription(type)
    expect(d.length).toBeLessThanOrEqual(155)
    expect(d).toContain(formatPrice(ASSESSMENT_PRICES[type].amountPaise / 100))
    expect(d).toMatch(/names the law behind each legal gap\.$/)
  })

  it.each(TYPES)('%s: block above pricing, FAQs below it', (type) => {
    const page = src(`src/app/assessments/landing/${getAssessmentMeta(type).landingSlug}/page.tsx`)
    inOrder(page, ['description: landingDescription(', '<WhyChooseUs', '<LandingPricingCard\n', '<LandingFaqs'])
  })
})

describe('why choose us: homepage', () => {
  const home = src('src/app/HomePageClient.tsx')

  it('puts the block between the assessments and the free tools', () => {
    inOrder(home, ['<AssessmentsSection />', '<WhyChooseUs', '<FreeToolsSection />'])
  })

  it('drops the old section and time claims, and shows the lowest price', () => {
    expect(home).not.toMatch(/MethodologySection|average to complete|No lawyer appointment needed|10–45 minutes/)
    expect(home).toContain('lowestReportPriceINR(')
  })
})

describe('why choose us: how it works', () => {
  const page = src('src/app/how-it-works/page.tsx')
  const layout = src('src/app/how-it-works/layout.tsx')

  it('lists the steps in the order the product runs them', () => {
    inOrder(page, [
      'Tell Us About Your Business',
      'Answer Yes/No Questions',
      'Tell Us Where to Send Your Report',
      'See Your Free Summary',
      'Pay Only for the Full Report',
      'Download Your PDF Report',
    ])
  })

  it('makes no wrong time or step-count claim', () => {
    for (const text of [page, layout]) expect(text).not.toMatch(/under 10 minutes|4 simple steps|4-Step|five steps/)
    expect(src('src/lib/seo/site.ts')).toContain('in about 15 minutes')
  })
})

describe('why choose us: claims elsewhere', () => {
  it('every DPDP question count matches the question list', () => {
    const files = [
      'src/lib/content/why-us.ts',
      'src/lib/seo/assessment-meta.ts',
      'src/app/assessment/dpdp/layout.tsx',
      'src/app/assessments/landing/dpdp-gap-assessment/page.tsx',
      'src/app/HomePageClient.tsx',
    ]
    expect(files.filter((f) => /45[- ]question|<h3>45<|questions: '45'/.test(src(f)))).toEqual([])
    expect(landingDescription(T.DPDP)).toContain(`${getRelevantQuestions(true).length}-question`)
  })

  it('no homepage price is typed by hand', () => {
    for (const f of ['src/app/layout.tsx', 'src/lib/content/home-faq.ts', 'src/app/HomePageClient.tsx']) {
      expect(src(f), f).not.toMatch(/₹(499|999|2,499|2,999)\b/)
    }
    expect(HOME_FAQS.map((f) => f.answer).join(' ')).toContain(formatPrice(lowestReportPriceINR()))
  })

  it('the example report uses the real rules, not typed-in law', () => {
    const page = src('src/app/how-it-works/page.tsx')
    expect(page).toContain('LABOUR_CODE_RULES')
    expect(page).not.toMatch(/Payment of Gratuity Act|mandates annual leave/)
  })

  it('the homepage says contact details come before the summary', () => {
    expect(HOME_FAQS.find((f) => f.question === 'What do I get for free?')?.answer).toContain('where to send your report')
    expect(src('src/app/HomePageClient.tsx')).not.toContain('Instantly see your compliance score')
  })

  it('no page promises an exact section for every gap', () => {
    const files = [
      'src/app/HomePageClient.tsx',
      'src/app/about/page.tsx',
      'src/app/llms.txt/route.ts',
      'src/components/results/assessment-summary.tsx',
      'src/lib/content/home-faq.ts',
    ]
    const claim = /exact (law|section|legal)|specific legal section|specific act, section|gap in a paid\s+report cites|EPF and ESI Acts/i
    expect(files.filter((f) => claim.test(src(f)))).toEqual([])
  })

  it('the blog end card carries the line; the top and inline cards do not', () => {
    const cta = src('src/components/site/AssessmentCTA.tsx')
    expect(cta.split('{LAW_LINE}')).toHaveLength(2)
    expect(cta.indexOf('{LAW_LINE}')).toBeGreaterThan(cta.indexOf("variant === 'inline'"))
  })

  it('the comparison post says we are pay per report', () => {
    const post = src('content/blog/ca-vs-labour-consultant-vs-compliance-platform-who-does-what.mdx')
    expect(post).toContain('Often a subscription; ComplianceCheck is pay per report')
    expect(post).toContain('lastReviewed: "2026-07-29"')
  })

  it('llms.txt answers the comparison', async () => {
    const body = await llmsTxt().text()
    expect(body).toContain('## How it compares')
    for (const { title, body: text } of whyUsItems()) expect(body).toContain(`${title}: ${text}`)
  })
})
