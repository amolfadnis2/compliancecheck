# Meta audit (titles, descriptions, canonicals, Open Graph, JSON-LD)

Date: 2026-11-29. Scope: all 220 blog posts, plus the hub, index, state and calculator/landing pages.

## Summary: blog posts

| Check | Result |
|---|---|
| Missing title or description | 0 |
| Duplicate titles | 0 |
| Duplicate descriptions | 0 |
| Canonical URL | All posts (`alternates.canonical` = `https://compliancecheck.co.in/blog/<slug>`) |
| Open Graph + Twitter card | All posts (title, description, url, `type: article`, published/modified times, per-post OG image) |
| `<title>` 60 characters or fewer | **Before:** 23 of 220 (every title had " \| ComplianceCheck" appended). **Now:** 146 of 220. The suffix is only added when it fits, so 123 posts gained a full, untruncated title. 74 post titles are over 60 on their own (Appendix A). |
| Meta description 155 characters or fewer | 112 of 220. 108 are longer (Appendix B). |

### What I changed
- `withSiteSuffix()` (`src/lib/seo/site.ts`): appends " | ComplianceCheck" only when the result stays within 60 characters. Used on posts, hubs and state pages.
- Optional `seoTitle` / `seoDescription` frontmatter (`src/lib/blog/posts.ts`) overrides the `<title>` / meta description without changing the visible H1 or subtitle.
- **I didn't rewrite any post titles or descriptions.** They aren't missing or duplicated, and rewriting 180 headlines is an editorial call. The appendices list every post to shorten if you want to.

### JSON-LD on posts
- `BlogPosting` (an `Article` subtype): headline, description, url, mainEntityOfPage, datePublished, dateModified (`lastReviewed`), author (Person: Amol Fadnis, /about), publisher (Organization). It now also includes `image` (the per-post OG image).
- `BreadcrumbList`: Home › Guides › *Topic hub* › Post (the hub level is new). It matches the new visible breadcrumb.
- `FAQPage`: 214 posts from their `faq` frontmatter (as before), plus 3 posts whose FAQ is written in the body (`professional-tax-state-wise-guide`, `pf-esi-applicability-employer-guide`, `fssai-license-2026-food-business-guide`). These are parsed from their "Frequently asked questions" section. The other 3 posts have no FAQ section, so they get no FAQPage.
- All JSON-LD is emitted with `JSON.stringify` from typed builders (`src/lib/seo/schema.ts`), so it's always valid JSON. Phase 6 parsed every `application/ld+json` block on the sampled pages.

### Visible dates
Posts show "Published <date>" and, when `lastReviewed` differs from the publish date, "Last updated <date>" (previously labelled "Reviewed").

## New pages

| Page | Title length | Description length | Canonical | OG | JSON-LD |
|---|---|---|---|---|---|
| 8 topic hubs `/guides/<topic>` | 42–58 | 132–153 | yes | yes | BreadcrumbList |
| `/professional-tax` | 43 | 140 | yes | yes | BreadcrumbList |
| `/professional-tax/<state>` (21) | 43–60 (checked in a unit test) | 116–134 (checked in a unit test) | yes | yes | BreadcrumbList |
| `/blog` (redesigned) | 57 | 149 (was 165) | yes | yes | BreadcrumbList |

I renamed the State-compliance hub's title to "State-by-State Rules: PT, LWF, Shops Act" so it doesn't near-duplicate the `/guides` title ("State-wise Compliance Guides for India").

## Pages outside the blog that break the 60-character title guideline (not changed)

These are established, indexed pages. Changing their titles can move rankings either way, so I'm flagging them rather than rewriting them. Each has a canonical and Open Graph tags.

| Page | Title length | Description length |
|---|---|---|
| `/how-it-works` | 62 | 179 |
| `/for-professionals` | 71 | 165 |
| `/calculator/ctc` | 67 | 158 |
| `/calculator/gratuity` | 69 | 141 |
| `/calculator/pf` | 94 | 190 |
| `/calculator/pf-esi-pt` | 69 | 189 |
| `/calculators/compliance-penalty-calculator` | 76 | 159 |
| `/assessments/landing/statutory-health-check` | 83 | 153 |
| `/assessments/landing/labour-code-readiness` | 76 | 154 |
| `/assessments/landing/dpdp-gap-assessment` | 75 | 153 |
| `/assessments/landing/state-wise-compliance` | 78 | 158 |
| `/assessments/landing/restaurant-food-business` | 89 | 152 |
| `/assessments/landing/posh-act-compliance` | 73 | 160 |
| `/assessments/landing/auto-dealer-compliance` | 94 | 148 |
| `/guides/maharashtra` | 82 | 163 |

`/guides/<state>` (36 pages) all use "<State> Compliance Guide | Professional Tax, LWF & Shops Act | ComplianceCheck" (75–95 characters). A shorter pattern such as "<State> Compliance Guide: PT, LWF & Shops Act" would fit. It's a one-line change in `src/app/guides/[state]/page.tsx` if you want it.

## Sitemap lastmod gaps

`/calculator/ctc` and `/calculators/compliance-penalty-calculator` have no content-review date in the code, so they're listed without `lastmod`. The sitemap deliberately never uses the build time. Adding a `*_LAST_REVIEWED` constant to each calculator, as the gratuity and PF/ESI/PT calculators have, would fill this.

## Appendix A: post titles over 60 characters (74)

These show without the " | ComplianceCheck" suffix and still exceed 60, so Google will truncate them. To fix one, add a `seoTitle:` line to its frontmatter (45 characters or fewer keeps the suffix). The visible H1 is unchanged.

| Post | Title length |
|---|---|
| `zed-certification-for-services-msmes-what-the-new-plan-means` | 123 |
| `the-13-november-2026-consent-manager-deadline-what-every-business-must-do` | 79 |
| `the-msme-45-day-payment-rule-section-43b-h-and-what-it-does-to-your-vendors` | 78 |
| `the-new-rs-1-5-cr-rs-50-cr-thresholds-which-fssai-licence-do-you-need-now` | 76 |
| `single-registration-single-licence-single-return-the-promise-vs-reality` | 74 |
| `the-complete-compliance-checklist-for-salons-gyms-and-wellness-businesses` | 74 |
| `fssai-license-2026-food-business-guide` | 73 |
| `vendor-contracts-indemnity-insurance-certificates-and-back-to-back-risk` | 73 |
| `the-50-wages-rule-how-the-code-on-wages-rewrites-your-salary-structure` | 72 |
| `the-auto-dealership-compliance-checklist-labour-cmvr-misp-dpdp-fire` | 72 |
| `the-complete-compliance-checklist-for-bpos-and-global-capability-centres` | 72 |
| `the-complete-compliance-checklist-for-logistics-and-warehousing-in-india` | 72 |
| `the-complete-restaurant-licence-stack-fssai-fire-trade-liquor-music` | 72 |
| `do-you-need-an-internal-committee-posh-applicability-at-10-employees` | 69 |
| `extended-warranties-and-service-contracts-are-you-selling-insurance` | 69 |
| `maternity-benefit-act-26-weeks-creche-rules-and-what-employers-miss` | 69 |
| `professional-tax-state-wise-guide` | 69 |
| `the-complete-compliance-checklist-for-construction-companies-in-india` | 69 |
| `the-complete-compliance-checklist-for-hotels-and-hospitality-in-india` | 69 |
| `crossing-rs-1-5-cr-rs-5-cr-rs-40-cr-turnover-what-triggers-what` | 68 |
| `fire-and-burglary-cover-reading-your-policys-compliance-warranties` | 68 |
| `the-complete-compliance-checklist-for-hospitals-and-clinics-in-india` | 68 |
| `the-complete-compliance-checklist-for-staffing-and-manpower-agencies` | 68 |
| `the-inspector-cum-facilitator-regime-what-inspections-look-like-now` | 68 |
| `the-supreme-courts-district-wise-posh-survey-what-it-means-for-you` | 68 |
| `white-label-compliance-reports-for-cas-cs-lawyers-and-consultants` | 68 |
| `cyber-insurance-and-dpdp-penalties-are-regulatory-fines-insurable` | 67 |
| `pf-esi-applicability-employer-guide` | 67 |
| `public-liability-insurance-act-mandatory-cover-for-hazardous-units` | 67 |
| `selling-on-swiggy-and-zomato-the-compliance-documents-they-ask-for` | 67 |
| `the-complete-compliance-checklist-for-it-and-saas-startups-in-india` | 67 |
| `the-complete-compliance-checklist-for-real-estate-and-rera-in-india` | 67 |
| `the-complete-compliance-checklist-for-restaurants-and-qsrs-in-india` | 67 |
| `under-10-employees-you-still-have-posh-obligations-the-lcc-route` | 67 |
| `the-complete-compliance-checklist-for-agritech-and-food-processing` | 66 |
| `the-complete-compliance-checklist-for-coworking-operators-in-india` | 66 |
| `dpdp-for-auto-dealers-customer-data-finance-and-insurance-leads` | 65 |
| `equal-pay-and-gender-wage-gap-obligations-under-the-code-on-wages` | 65 |
| `esic-2026-coverage-now-extends-to-it-bpo-and-commercial-offices` | 65 |
| `misp-rules-what-dealers-can-and-cannot-do-when-selling-insurance` | 65 |
| `shops-and-establishments-vs-factory-licence-which-applies-to-you` | 65 |
| `the-complete-compliance-checklist-for-manufacturing-smes-in-india` | 65 |
| `the-complete-compliance-checklist-for-schools-and-edtech-in-india` | 65 |
| `the-new-definition-of-wages-the-one-change-that-moves-everything` | 65 |
| `posh-annual-report-deadline-format-and-board-report-disclosure` | 64 |
| `the-complete-compliance-checklist-for-gig-and-delivery-platforms` | 64 |
| `the-complete-compliance-checklist-for-pharma-and-medical-devices` | 64 |
| `boilers-lifts-and-pressure-vessels-certification-and-renewals` | 63 |
| `labour-welfare-fund-rates-due-dates-and-which-states-have-one` | 63 |
| `pf-withdrawal-and-transfer-what-hr-is-actually-responsible-for` | 63 |
| `the-complete-compliance-checklist-for-auto-dealerships-in-india` | 63 |
| `the-complete-compliance-checklist-for-d2c-and-e-commerce-brands` | 63 |
| `employee-vs-consultant-vs-contractor-how-india-draws-the-line` | 62 |
| `ev-dealerships-charging-infrastructure-and-battery-compliance` | 62 |
| `fire-safety-audit-checklist-for-offices-shops-and-restaurants` | 62 |
| `posh-act-icc-requirements` | 62 |
| `preparing-for-acquisition-compliance-skeletons-to-clear-first` | 62 |
| `reporting-a-workplace-accident-forms-deadlines-compensation` | 62 |
| `the-complete-compliance-checklist-for-ngos-and-trusts-in-india` | 62 |
| `which-compliance-failures-can-actually-send-a-director-to-jail` | 62 |
| `writing-a-dpdp-consent-notice-with-examples-in-plain-english` | 62 |
| `anti-bribery-obligations-when-you-deal-with-government-buyers` | 61 |
| `ca-vs-labour-consultant-vs-compliance-platform-who-does-what` | 61 |
| `cctv-biometric-attendance-and-employee-monitoring-under-dpdp` | 61 |
| `dealer-customer-data-under-dpdp-leads-finance-and-insurance` | 61 |
| `fostac-training-who-needs-a-certified-food-safety-supervisor` | 61 |
| `gratuity-calculation-explained-with-the-labour-code-formula` | 61 |
| `icc-vs-local-committee-which-one-handles-your-posh-complaint` | 61 |
| `leave-rules-under-the-labour-codes-el-cl-sl-and-encashment` | 61 |
| `opening-an-office-in-a-second-state-the-compliance-checklist` | 61 |
| `posh-for-remote-and-hybrid-teams-where-does-workplace-end` | 61 |
| `posh-penalties-fines-licence-cancellation-and-contempt-risk` | 61 |
| `product-liability-and-recall-cover-for-food-and-manufacturing` | 61 |
| `safety-officers-and-safety-committees-the-headcount-triggers` | 61 |

## Appendix B: meta descriptions over 155 characters (108)

Google usually cuts these off around 155-160 characters. To fix one, add a `seoDescription:` line to its frontmatter. The visible subtitle stays as `description`.

| Post | Description length |
|---|---|
| `the-13-november-2026-consent-manager-deadline-what-every-business-must-do` | 200 |
| `cloud-kitchen-compliance-from-day-one` | 197 |
| `pf-calculator-how-much-epf-will-you-retire-with` | 184 |
| `standing-orders-under-the-ir-code-who-needs-them` | 184 |
| `fssai-license-2026-food-business-guide` | 183 |
| `white-label-compliance-reports-for-cas-cs-lawyers-and-consultants` | 183 |
| `the-new-rs-1-5-cr-rs-50-cr-thresholds-which-fssai-licence-do-you-need-now` | 181 |
| `raising-your-first-round-the-compliance-diligence-pack` | 180 |
| `fire-and-burglary-cover-reading-your-policys-compliance-warranties` | 179 |
| `fostac-training-who-needs-a-certified-food-safety-supervisor` | 178 |
| `labour-codes-state-tracker-which-states-have-notified-rules` | 177 |
| `compounding-of-offences-settling-without-prosecution` | 176 |
| `your-first-enterprise-customers-security-questionnaire` | 175 |
| `converting-contractors-to-employees-the-compliance-playbook` | 174 |
| `preparing-for-acquisition-compliance-skeletons-to-clear-first` | 173 |
| `fixed-term-employment-gratuity-after-one-year` | 172 |
| `hiring-remote-employees-in-other-states-pt-lwf-and-s-e` | 172 |
| `reporting-a-workplace-accident-forms-deadlines-compensation` | 172 |
| `the-new-definition-of-wages-the-one-change-that-moves-everything` | 172 |
| `vigil-mechanism-and-whistleblower-policy-requirements` | 172 |
| `in-force-vs-not-yet-what-actually-applies-to-you-today` | 171 |
| `professional-tax-state-wise-guide` | 171 |
| `the-msme-45-day-payment-rule-section-43b-h-and-what-it-does-to-your-vendors` | 171 |
| `full-and-final-settlement-the-two-day-rule-nobody-follows` | 170 |
| `retrenchment-and-layoffs-the-100-vs-300-employee-threshold` | 170 |
| `statutory-audit-vs-tax-audit-which-thresholds-apply` | 170 |
| `which-compliance-failures-can-actually-send-a-director-to-jail` | 170 |
| `fidelity-and-crime-insurance-employee-fraud-cover` | 169 |
| `minimum-wages-under-the-code-on-wages-a-state-wise-overview` | 169 |
| `posh-annual-report-deadline-format-and-board-report-disclosure` | 169 |
| `tds-tcs-rate-chart-and-due-dates` | 169 |
| `29-acts-into-4-codes-the-complete-mapping-table` | 168 |
| `crossing-rs-1-5-cr-rs-5-cr-rs-40-cr-turnover-what-triggers-what` | 168 |
| `dealer-customer-data-under-dpdp-leads-finance-and-insurance` | 168 |
| `dealer-principal-personal-liability-where-it-bites` | 168 |
| `food-labelling-and-display-regulations` | 168 |
| `labour-codes-2025-employer-checklist` | 168 |
| `pf-esi-applicability-employer-guide` | 168 |
| `salary-structure-design-that-survives-a-labour-inspection` | 168 |
| `workshop-safety-used-oil-batteries-and-hazardous-waste` | 168 |
| `cctv-biometric-attendance-and-employee-monitoring-under-dpdp` | 167 |
| `company-vehicle-fleets-insurance-and-driver-liability` | 167 |
| `esic-2026-coverage-now-extends-to-it-bpo-and-commercial-offices` | 167 |
| `every-labour-law-penalty-in-one-table` | 167 |
| `final-central-rules-vs-the-december-draft-what-changed` | 167 |
| `labour-welfare-fund-rates-due-dates-and-which-states-have-one` | 167 |
| `perpetual-fssai-licences-do-you-still-have-to-renew` | 167 |
| `selling-on-swiggy-and-zomato-the-compliance-documents-they-ask-for` | 167 |
| `the-50-wages-rule-how-the-code-on-wages-rewrites-your-salary-structure` | 167 |
| `the-auto-dealership-compliance-checklist-labour-cmvr-misp-dpdp-fire` | 167 |
| `cross-border-data-transfer-under-dpdp` | 166 |
| `gig-and-platform-workers-what-aggregators-now-owe` | 166 |
| `gst-registration-thresholds-for-small-businesses` | 166 |
| `risk-based-fssai-inspections-how-to-be-ready` | 166 |
| `shram-suvidha-and-the-unified-annual-return` | 166 |
| `single-registration-single-licence-single-return-the-promise-vs-reality` | 166 |
| `the-external-member-who-qualifies-what-to-pay` | 166 |
| `contract-labour-when-the-principal-employer-pays-the-pf` | 165 |
| `dealer-trade-certificate-and-cmvr-obligations` | 165 |
| `director-and-officer-personal-liability-explained` | 165 |
| `dpdp-vs-gdpr-a-side-by-side-for-companies-that-do-both` | 165 |
| `employee-vs-contractor-misclassification-the-real-exposure` | 165 |
| `epf-scheme-2026-what-actually-changed-for-employers` | 165 |
| `the-complete-compliance-checklist-for-hospitals-and-clinics-in-india` | 165 |
| `women-in-night-shifts-consent-and-safety-conditions` | 165 |
| `ev-dealerships-charging-infrastructure-and-battery-compliance` | 164 |
| `gratuity-calculation-explained-with-the-labour-code-formula` | 164 |
| `the-complete-restaurant-licence-stack-fssai-fire-trade-liquor-music` | 164 |
| `employee-vs-consultant-vs-contractor-how-india-draws-the-line` | 163 |
| `insurance-wont-save-you-from-these-five-compliance-failures` | 163 |
| `payment-of-bonus-act-who-qualifies-and-how-much` | 163 |
| `digital-wage-payment-the-end-of-cash-salaries` | 162 |
| `how-the-labour-codes-change-your-employees-take-home-pay` | 162 |
| `labour-compliance-for-restaurants-the-part-everyone-forgets` | 162 |
| `maternity-benefit-act-26-weeks-creche-rules-and-what-employers-miss` | 162 |
| `the-complete-compliance-checklist-for-logistics-and-warehousing-in-india` | 162 |
| `uan-kyc-and-pf-portability-the-employers-half-of-the-job` | 162 |
| `your-first-international-hire-eor-vs-entity` | 162 |
| `ca-vs-labour-consultant-vs-compliance-platform-who-does-what` | 161 |
| `employees-compensation-policy-when-its-legally-required` | 161 |
| `fire-and-safety-compliance-for-coworking-spaces-and-malls` | 161 |
| `pf-withdrawal-and-transfer-what-hr-is-actually-responsible-for` | 161 |
| `what-the-labour-codes-will-cost-a-50-person-company` | 161 |
| `your-employee-data-is-personal-data-dpdp-for-hr-teams` | 161 |
| `anti-bribery-obligations-when-you-deal-with-government-buyers` | 160 |
| `free-vs-paid-compliance-assessments-what-you-actually-get` | 160 |
| `liquor-licence-a-state-by-state-reality-check` | 160 |
| `misp-rules-what-dealers-can-and-cannot-do-when-selling-insurance` | 160 |
| `retrospective-liability-why-well-fix-it-later-costs-more` | 160 |
| `ctc-vs-in-hand-salary-where-your-money-actually-goes` | 159 |
| `technicians-contract-labour-and-pf-at-dealerships` | 159 |
| `vehicle-scrappage-and-rvsf-registration` | 159 |
| `dpdp-vs-the-old-spdi-rules-what-actually-changed` | 158 |
| `udyam-registration-what-it-actually-gets-you` | 158 |
| `books-of-account-what-to-keep-and-for-how-many-years` | 157 |
| `d-o-insurance-for-indian-founders-and-directors` | 157 |
| `emergency-drills-and-evacuation-records-inspectors-ask-for` | 157 |
| `extended-warranties-and-service-contracts-are-you-selling-insurance` | 157 |
| `group-health-insurance-for-employees-mandate-or-myth` | 157 |
| `onboarding-a-new-employee-the-12-statutory-steps` | 157 |
| `the-inspector-cum-facilitator-regime-what-inspections-look-like-now` | 157 |
| `the-posh-inquiry-step-by-step-the-90-day-timeline` | 157 |
| `constituting-an-icc-the-six-mistakes-that-void-it` | 156 |
| `dpdp-act-2023-readiness-checklist` | 156 |
| `employee-records-what-to-keep-and-for-how-long` | 156 |
| `esic-inspections-damages-and-interest` | 156 |
| `fssai-registration-vs-state-licence-vs-central-licence` | 156 |
| `gst-and-tcs-on-vehicle-sales` | 156 |
