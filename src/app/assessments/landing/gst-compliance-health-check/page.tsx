import type { Metadata } from 'next'
import { DEFAULT_OPEN_GRAPH } from '@/lib/seo/site'
import Link from 'next/link'
import { LandingRelatedLinks } from '@/components/site/LandingRelatedLinks'
import styles from '../assessment-landing.module.css'
import { ASSESSMENT_TYPES, ASSESSMENT_PRICES } from '@/lib/constants/assessment-types'
import { formatPrice } from '@/lib/constants/india'
import { GST_CATEGORIES, GST_QUESTIONS } from '@/lib/assessments/gst-compliance-questions'
import { LandingSchema } from '@/lib/seo/LandingSchema'
import { AssessmentLandingTracker } from '@/components/analytics/AssessmentLandingTracker'
import { LandingPricingCard } from '@/components/site/LandingPricingCard'
import { LandingFaqs } from '@/components/site/LandingFaqs'
import { WhyChooseUs } from '@/components/site/WhyChooseUs'
import { landingDescription } from '@/lib/content/why-us'

const PRICE = formatPrice(Math.round(ASSESSMENT_PRICES[ASSESSMENT_TYPES.GST_COMPLIANCE].amountPaise / 100))
const PATH = '/assessment/gst-compliance'
const URL = 'https://compliancecheck.co.in/assessments/landing/gst-compliance-health-check'

export const metadata: Metadata = {
  title: 'GST Compliance Health Check: ITC, Returns & Notice Risk',
  description: landingDescription(ASSESSMENT_TYPES.GST_COMPLIANCE),
  alternates: { canonical: URL },
  openGraph: {
    ...DEFAULT_OPEN_GRAPH,
    title: 'GST Compliance Health Check | ComplianceCheck',
    description: 'Where is your GST process exposed? A guided health check with a score and a prioritised fix list.',
    type: 'website',
    url: URL,
    siteName: 'ComplianceCheck',
  },
}

const COVERAGE: Record<string, string> = {
  reg: 'State-wise thresholds (Rs 40 lakh / 20 lakh / 10 lakh), compulsory registration, every place of business, composition eligibility.',
  inv: 'Rule 46 invoice particulars, GST 2.0 rates (22 Sept 2025), e-invoice above Rs 5 crore, the IRP 30-day limit, e-way bills, Section 34 credit notes.',
  itc: 'Monthly GSTR-2B reconciliation, IMS accept / reject, Rule 88D (DRC-01C), the 180-day rule, blocked credits and Rule 42/43 reversals.',
  rcm: 'Reverse-charge purchases paid in cash, self-invoices and payment vouchers.',
  ret: 'On-time GSTR-1 / 3B, Section 50 interest, GSTR-1A corrections after the 3B lock, the three-year time-bar, e-commerce TCS.',
  ann: 'GSTR-9 above Rs 2 crore, GSTR-9C above Rs 5 crore, year-end reconciliation and DRC-03.',
  rec: '72-month record retention, weekly notice checks, DRC-01B / 01C and ASMT-10 replies, clear ownership.',
}

export default function GstComplianceHealthCheckPage() {
  const accentColor = '#0F766E'
  const accentLight = '#14B8A6'

  return (
    <div className={styles.page}>
      <LandingSchema type={ASSESSMENT_TYPES.GST_COMPLIANCE} />
      <AssessmentLandingTracker type={ASSESSMENT_TYPES.GST_COMPLIANCE} />
      <nav className={styles.nav}>
        <div className={styles.container}>
          <div className={styles.navContent}>
            <Link href="/" className={styles.logo}><div className={styles.logoIcon}>✓</div>ComplianceCheck</Link>
            <Link href={PATH} className={styles.navCta} style={{ background: accentColor }}>Start — Free Summary</Link>
          </div>
        </div>
      </nav>

      <section className={styles.hero} style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #F0FDFA 100%)' }}>
        <div className={styles.container}>
          <div className={styles.heroGrid}>
            <div>
              <div className={styles.heroBadge} style={{ background: `${accentColor}15`, border: `1px solid ${accentColor}30`, color: accentColor }}>
                Updated for GST 2.0, the GSTR-3B lock and IMS
              </div>
              <h1 className={styles.heroTitle}>GST Compliance Health Check</h1>
              <p className={styles.heroSubtitle}>
                Is your GST process leaving you open to notices, interest or lost input tax credit? Answer guided yes/no questions and get a score, the gaps that matter most, and a fix list you can hand to your CA. No GST portal login needed.
              </p>
              <ul className={styles.heroFeatures}>
                {['Registration and composition checks', 'E-invoice and e-way bill applicability', 'ITC, GSTR-2B and IMS reconciliation', 'Return filing, interest and the 3-year time-bar', 'Annual return (GSTR-9 / 9C) and notices'].map((feature) => (
                  <li key={feature}><span className={styles.featureCheck} style={{ background: `${accentColor}15`, color: accentColor }}>✓</span>{feature}</li>
                ))}
              </ul>
              <Link href={PATH} className={styles.btnPrimary} style={{ background: accentColor, boxShadow: `0 4px 14px ${accentColor}50` }}>
                Start — Free Summary →
              </Link>
              <div className={styles.alertBanner} style={{ background: 'linear-gradient(135deg, rgba(220, 38, 38, 0.1) 0%, rgba(220, 38, 38, 0.05) 100%)', border: '1px solid rgba(220, 38, 38, 0.2)' }}>
                <div className={styles.alertIcon} style={{ background: 'rgba(220, 38, 38, 0.1)' }}>⚠️</div>
                <div className={styles.alertContent}>
                  <h4 style={{ color: '#DC2626' }}>Old gaps are now permanent</h4>
                  <p>A GST return cannot be filed more than three years after its due date. From 1 April 2027 the limit for GSTR-1 and GSTR-3B shrinks to 30 November after the financial year. GSTR-3B outward tax is locked to GSTR-1. Errors have to be caught at source.</p>
                </div>
              </div>
            </div>
            <div className={styles.heroVisual}>
              <div className={styles.visualHeader}>
                <div className={styles.visualIcon} style={{ background: `linear-gradient(135deg, ${accentColor} 0%, ${accentLight} 100%)` }}>🧾</div>
                <div className={styles.visualTitle}>{GST_CATEGORIES.length} Areas Covered</div>
              </div>
              <div className={styles.visualAreas} style={{ gridTemplateColumns: '1fr' }}>
                {GST_CATEGORIES.map((cat) => (
                  <div key={cat.id} className={styles.areaItem} style={{ textAlign: 'left' }}>{cat.name}</div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.statsBar}>
        <div className={styles.container}>
          <div className={styles.statsGrid}>
            <div className={styles.statItem}><h3>{GST_QUESTIONS.length}</h3><p>Questions (max)</p></div>
            <div className={styles.statItem}><h3>~10 min</h3><p>To Complete</p></div>
            <div className={styles.statItem}><h3>{GST_CATEGORIES.length}</h3><p>GST Areas</p></div>
            <div className={styles.statItem}><h3>{PRICE}</h3><p>Full Report</p></div>
          </div>
        </div>
      </section>

      <section className={styles.coverage}>
        <div className={styles.container}>
          <div className={styles.sectionHeader}><h2>What&apos;s Covered</h2><p>Only the questions that apply to your turnover and set-up are asked</p></div>
          <div className={styles.coverageGrid} style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
            {GST_CATEGORIES.map((cat) => (
              <div key={cat.id} className={styles.coverageCard} style={{ borderLeft: `4px solid ${accentColor}` }}><h3>{cat.name}</h3><p>{COVERAGE[cat.id]}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.howItWorks} style={{ background: '#F0FDFA' }}>
        <div className={styles.container}>
          <div className={styles.sectionHeader}><h2>How It Works</h2><p>From set-up questions to an action plan</p></div>
          <div className={styles.stepsGrid}>
            {[
              { title: 'Your GST set-up', desc: 'Registered or not, turnover band, composition, marketplaces, inter-state goods' },
              { title: 'Tailored questions', desc: 'Only the checks that apply to you, e.g. e-invoice only above Rs 5 crore' },
              { title: 'Score and gaps', desc: 'Area-wise score with your critical gaps, free' },
              { title: 'Action plan', desc: 'Full PDF with legal references, portal links and fix steps' },
            ].map((step, i) => (
              <div key={step.title} className={styles.stepCard} style={{ background: 'white' }}>
                <div className={styles.stepNumber} style={{ background: accentColor }}>{i + 1}</div>
                <h3>{step.title}</h3><p>{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <WhyChooseUs type={ASSESSMENT_TYPES.GST_COMPLIANCE} containerClassName={styles.container} />

      <section className={styles.pricing} style={{ background: '#F0FDFA' }}>
        <div className={styles.container}>
          <div className={styles.sectionHeader}><h2>Simple, Transparent Pricing</h2><p>No subscriptions. Pay only for the full report.</p></div>
          <LandingPricingCard
            type={ASSESSMENT_TYPES.GST_COMPLIANCE}
            accentColor={accentColor}
            ctaHref={PATH}
            features={['Up to 32 tailored GST checks', 'Area-wise score and critical gaps', '0-30 / 31-90 / 90+ day action plan', 'CGST Act / Rules reference for every gap', 'GST portal, IRP and e-way bill links', 'Professional PDF to share with your CA']}
          />
        </div>
      </section>

      <LandingFaqs type={ASSESSMENT_TYPES.GST_COMPLIANCE} containerClassName={styles.container} />

      <section className={styles.finalCta}>
        <div className={styles.container}>
          <h2>Find your GST gaps before the department does</h2>
          <p>Notices now come from automated matching of GSTR-1, GSTR-3B and GSTR-2B. Check your process today.</p>
          <Link href={PATH} className={styles.btnWhite}>Start — Free Summary →</Link>
        </div>
      </section>

      <LandingRelatedLinks type={ASSESSMENT_TYPES.GST_COMPLIANCE} containerClassName={styles.container} />

      <footer className={styles.footer}>
        <div className={styles.container}>
          <div className={styles.footerContent}>
            <div className={styles.footerLinks}>
              <Link href="/">Home</Link><Link href="/">All Assessments</Link><Link href="/blog">Guides</Link><Link href="/contact">Contact</Link><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Service</Link>
            </div>
            <div className={styles.footerCopy}>© {new Date().getFullYear()} ComplianceCheck. All rights reserved.</div>
          </div>
        </div>
      </footer>
    </div>
  )
}
