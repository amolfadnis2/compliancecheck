/**
 * Topic clusters — one hub page per cluster at /guides/<cluster>, the
 * "Related guides" block on posts, and the grouping on /blog.
 *
 * A post's cluster comes from @/lib/blog/cta-map. Hub intros describe what
 * the guides cover; they deliberately contain no statutory figures (those
 * live in the posts, which carry their own review dates).
 *
 * Server-only (reads posts from disk).
 */

import { ASSESSMENT_TYPES, type AssessmentType } from '@/lib/constants/assessment-types'
import { getAllPosts, getRelatedPosts, type PostMeta } from './posts'
import { getBlogCta, type BlogCalculator, type BlogCluster } from './cta-map'

export interface ClusterHub {
  key: BlogCluster
  /** Short name used in breadcrumbs and cards. */
  name: string
  /** <title> without the site suffix — keep "<name> | ComplianceCheck" under 60 chars. */
  title: string
  /** Meta description, under 155 chars. */
  description: string
  /** Hub intro paragraph(s). No legal figures. */
  intro: string[]
  assessment: AssessmentType
  calculators: BlogCalculator[]
  /** Extra in-site links shown on the hub (e.g. state pages). */
  links?: { href: string; label: string }[]
}

export const CLUSTER_HUBS: ClusterHub[] = [
  {
    key: 'labour-codes',
    name: 'Labour Codes',
    title: 'Labour Codes Guides for Employers',
    description:
      'Plain-English guides to the four Labour Codes: wages, working hours, leave, standing orders, retrenchment, inspections and what employers must change.',
    intro: [
      'The four Labour Codes (Wages, Social Security, Industrial Relations and Occupational Safety) replaced most of India\'s older central labour laws.',
      'These guides explain what changed for wages, working hours, leave, standing orders, retrenchment, factories and inspections, and what HR and founders need to update.',
    ],
    assessment: ASSESSMENT_TYPES.LABOUR_CODE,
    calculators: ['ctc', 'gratuity', 'penalty'],
  },
  {
    key: 'payroll-pf-esi',
    name: 'Payroll, PF & ESI',
    title: 'Payroll, PF & ESI Guides',
    description:
      'Guides to compliant payroll in India: PF and ESI applicability and contributions, gratuity, bonus, payslips, TDS on salary and full-and-final settlement.',
    intro: [
      'Payroll is where most statutory deductions and employer contributions happen, and where small mistakes repeat every month.',
      'These guides cover PF and ESI applicability and contributions, UAN and transfers, gratuity, bonus, payslips, overtime, TDS on salary and full-and-final settlement.',
    ],
    // The Statutory Health Check covers exactly PF, ESI, PT, gratuity and bonus.
    assessment: ASSESSMENT_TYPES.STATUTORY_HEALTH,
    calculators: ['pf-esi-pt', 'gratuity', 'ctc', 'pf'],
  },
  {
    key: 'posh',
    name: 'POSH',
    title: 'POSH Act Guides for Employers',
    description:
      'Guides to the POSH Act: Internal Committee set-up, policy, training, inquiries, annual reports, SHe-Box and penalties for employers.',
    intro: [
      'The Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013 (the POSH Act) sets out what employers must put in place to prevent and handle complaints.',
      'These guides cover constituting an Internal Committee, writing a policy, training, running an inquiry, annual reporting, SHe-Box and the cost of getting it wrong.',
    ],
    assessment: ASSESSMENT_TYPES.POSH,
    calculators: ['penalty'],
  },
  {
    key: 'state-compliance',
    name: 'State-wise compliance',
    title: 'State-by-State Rules: PT, LWF, Shops Act',
    description:
      'Guides to the rules that change by state: Professional Tax, Labour Welfare Fund, Shops & Establishment, minimum wages and multi-state hiring.',
    intro: [
      'Some obligations are set by each state rather than the Centre, so the same business can owe different things in Pune, Bengaluru and Gurugram.',
      'These guides cover Professional Tax, Labour Welfare Fund, Shops & Establishment registration, minimum wages, state Labour Code rules and hiring in a second state.',
    ],
    assessment: ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE,
    calculators: ['pf-esi-pt'],
    links: [
      { href: '/professional-tax', label: 'Professional Tax by state' },
      { href: '/guides', label: 'Compliance guide for every state and UT' },
    ],
  },
  {
    key: 'dpdp',
    name: 'DPDP & data protection',
    title: 'DPDP Act Guides for Businesses',
    description:
      'Guides to the Digital Personal Data Protection Act: consent notices, breach reporting, data retention, vendor contracts, DPOs and sector playbooks.',
    intro: [
      'The Digital Personal Data Protection Act, 2023 and its Rules govern how businesses collect, use, share and protect personal data, including employee data.',
      'These guides cover consent notices, data principal requests, breach reporting, retention, vendor contracts, cross-border transfers, Data Protection Officers and sector-specific playbooks.',
    ],
    assessment: ASSESSMENT_TYPES.DPDP,
    calculators: ['penalty'],
  },
  {
    key: 'food-business',
    name: 'Restaurants & food businesses',
    title: 'Restaurant & Food Compliance Guides',
    description:
      'Compliance guides for restaurants, QSRs, cloud kitchens and food brands: FSSAI licences, labelling, inspections, fire, liquor and labour rules.',
    intro: [
      'Food businesses sit under several regulators at once: FSSAI for food safety, local bodies for trade and health licences, fire departments, excise for liquor, and labour departments for staff.',
      'These guides cover choosing and renewing an FSSAI licence, labelling, hygiene ratings, inspections, delivery-platform documents and the labour side of running a kitchen.',
    ],
    assessment: ASSESSMENT_TYPES.FOOD_BUSINESS,
    calculators: ['penalty'],
  },
  {
    key: 'auto-dealers',
    name: 'Auto dealerships',
    title: 'Auto Dealership Compliance Guides',
    description:
      'Compliance guides for 2-wheeler and 4-wheeler dealers: trade certificates, CMVR, MISP insurance rules, customer data, workshops, EVs and GST.',
    intro: [
      'Vehicle dealerships combine retail, finance and insurance selling, a workshop and a showroom, so they answer to transport, insurance, environment, data and labour rules at the same time.',
      'These guides cover trade certificates and CMVR, MISP insurance selling, customer data under DPDP, workshop waste, showroom fire safety, EV charging, used-car sales and GST.',
    ],
    assessment: ASSESSMENT_TYPES.AUTO_DEALER,
    calculators: ['penalty'],
  },
  {
    key: 'gst',
    name: 'GST',
    title: 'GST Compliance Guides for Businesses',
    description:
      'Guides to GST for Indian businesses: registration, composition, e-invoicing, ITC and GSTR-2B, returns, late fees, annual returns and notices.',
    intro: [
      'GST touches every sale and purchase, so small process gaps repeat every month and surface later as interest, blocked input tax credit or a notice.',
      'These guides cover when you must register, the composition scheme, e-invoicing and e-way bills, input tax credit reconciliation, return filing, late fees, the annual return and how to answer GST notices.',
    ],
    assessment: ASSESSMENT_TYPES.GST_COMPLIANCE,
    calculators: ['gst-registration', 'gst-late-fee', 'gst'],
  },
  {
    key: 'business-compliance',
    name: 'Licences, safety & business compliance',
    title: 'Licences, Safety & Business Compliance',
    description:
      'Guides to factory licences, fire NOCs, safety, headcount thresholds, company filings, insurance and sector compliance checklists for Indian SMEs.',
    intro: [
      'Beyond labour and payroll, a growing business picks up licences, safety duties, company-law filings and insurance requirements as it adds people, premises and revenue.',
      'These guides cover factory and building approvals, fire NOCs and safety records, what changes at each headcount threshold, company filings, insurance, enforcement and sector-by-sector checklists.',
    ],
    assessment: ASSESSMENT_TYPES.STATUTORY_HEALTH,
    calculators: ['penalty'],
  },
]

/**
 * Top posts by visitors (PostHog, last 60 days to 28 December 2026) — featured on /blog.
 * Update when the traffic mix changes.
 */
export const FEATURED_POST_SLUGS = [
  'the-2027-master-compliance-calendar-all-laws-one-page',
  'leave-rules-under-the-labour-codes-el-cl-sl-and-encashment',
  'the-external-member-who-qualifies-what-to-pay',
  'canteen-creche-and-restroom-thresholds-explained',
  '29-acts-into-4-codes-the-complete-mapping-table',
  'professional-tax-state-wise-guide',
]

export function getClusterHub(key: string): ClusterHub | null {
  return CLUSTER_HUBS.find((c) => c.key === key) ?? null
}

export function hubPath(key: BlogCluster): string {
  return `/guides/${key}`
}

export function getPostCluster(post: PostMeta): ClusterHub {
  const key = getBlogCta(post.slug, post.relatedAssessment).cluster
  return getClusterHub(key) ?? CLUSTER_HUBS[CLUSTER_HUBS.length - 1]
}

/** All published posts in a cluster, newest first. */
export function getClusterPosts(key: BlogCluster): PostMeta[] {
  return getAllPosts().filter((p) => getBlogCta(p.slug, p.relatedAssessment).cluster === key)
}

/**
 * "Related guides" for a post: posts from the same cluster (curated
 * `related` slugs first, then shared tags, then newest), topped up from the
 * whole blog if the cluster is small.
 */
export function getClusterRelatedPosts(post: PostMeta, limit = 4): PostMeta[] {
  const key = getBlogCta(post.slug, post.relatedAssessment).cluster
  const pool = getClusterPosts(key)
  const picked = getRelatedPosts(post, limit, pool)
  if (picked.length >= limit) return picked
  const extra = getRelatedPosts(post, limit).filter((p) => !picked.some((q) => q.slug === p.slug))
  return [...picked, ...extra].slice(0, limit)
}
