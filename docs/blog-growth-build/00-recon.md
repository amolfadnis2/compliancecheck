# Blog growth build — Phase 0 recon

Date: 2026-11-29. Branch: `feat/blog-growth-build` (from `master` @ `f8b2e267`).
Baseline: `npm run lint` and `npm run build` pass on master before any change.

## 1. Blog

| What | Where |
|---|---|
| Posts | `content/blog/*.mdx` — 220 MDX files with YAML frontmatter, all `draft: false` |
| Content layer | `src/lib/blog/posts.ts` (`getAllPosts`, `getPost`, `getRelatedPosts`) — reads the files with `fs` + `gray-matter` at build time |
| Post route | `src/app/blog/[slug]/page.tsx` — **SSG** via `generateStaticParams` (`●` in the build output), MDX rendered server-side with `next-mdx-remote/rsc` + `remark-gfm` |
| OG image | `src/app/blog/[slug]/opengraph-image.tsx` |
| MDX element styles | `src/components/blog/mdx-components.tsx` |
| Layout | `src/components/site/ContentShell.tsx` (site header/footer wrapper) |
| Index | `src/app/blog/page.tsx` — a single newest-first list of all 220 posts, no grouping, no CTA |

Frontmatter fields used: `title`, `description`, `date`, `lastReviewed`, `author`, `tags`, `relatedAssessment` (all 220 posts have one), `related` (curated "Also read" slugs), `faq` (214 posts have a real FAQ array), `draft`.

Already present on every post: one end-of-post `AssessmentCTA` card (from `relatedAssessment`), an "Also read" block (curated `related` + tag overlap), `Article` + `BreadcrumbList` JSON-LD, `FAQPage` JSON-LD when `faq` exists, visible "Published" / "Reviewed" dates, canonical + Open Graph.

Missing: no CTA above the fold or mid-article, CTA links carry no attribution (`?src=`), no click tracking, no topic hubs, no cluster grouping on `/blog`.

Only 3 posts contain a hand-written "Start free assessment" block; ~12 links inside post bodies point straight at `/assessment/<route>`.

**Not an external CMS** — content is in the repo and safe to modify. No stop condition hit.

## 2. Assessments (7)

Single source of truth for routes: `src/lib/seo/assessment-meta.ts` (`ASSESSMENT_META`).

| Assessment | Type constant | Landing page (indexed) | App route (noindex) |
|---|---|---|---|
| Statutory Health | `statutory_health` | `/assessments/landing/statutory-health-check` | `/assessment/statutory-health` |
| Labour Code | `labour_code` | `/assessments/landing/labour-code-readiness` | `/assessment/labour-code` |
| DPDP | `dpdp` | `/assessments/landing/dpdp-gap-assessment` | `/assessment/dpdp` |
| State-wise | `state_wise_compliance` | `/assessments/landing/state-wise-compliance` | `/assessment/state-wise-compliance` |
| Food Business | `food_business` | `/assessments/landing/restaurant-food-business` | `/assessment/food-business` |
| POSH | `posh` | `/assessments/landing/posh-act-compliance` | `/assessment/posh` |
| Auto Dealer | `auto_dealer` | `/assessments/landing/auto-dealer-compliance` | `/assessment/auto-dealer` |

Landing pages are server components (`src/app/assessments/landing/*/page.tsx`) with hard-coded "Start" links to the app route.

## 3. Calculators

| Calculator | Route |
|---|---|
| Compliance penalty | `/calculators/compliance-penalty-calculator` (+ `/methodology`) |
| CTC | `/calculator/ctc` |
| Gratuity | `/calculator/gratuity` |
| PF (EPF corpus / retirement, employee view) | `/calculator/pf` |
| PF, ESI & Professional Tax (employer view) | `/calculator/pf-esi-pt` |

Calculators already link to posts: `CalculatorGuide` → `RelatedGuides` (`src/components/site/CalculatorGuide.tsx`, slugs in `src/lib/calculators/guide-content.ts`), and the penalty and PF pages render `RelatedGuides` directly.

## 4. PostHog

- Init: `src/components/providers/posthog-provider.tsx` (client, `capture_pageview: false`, manual `$pageview` on route change, cookieless until consent).
- Typed wrappers: `src/lib/analytics/tracking.ts` (`analytics.*`, `safeCapture` logs to the console in dev when PostHog isn't loaded); event names in `src/lib/analytics/events.ts`; `useAssessmentTracking` hook in `src/lib/analytics/hooks.ts`.

### `assessment_landing_view`
Fires in exactly **one** place: `src/app/assessment/auto-dealer/page.tsx` (the auto-dealer *app* page, on mount). **None of the 7 landing pages fire it.** That is why it reads 0 for blog visitors: blog CTAs link to landing pages, which never send the event.

### `assessment_started`
| Assessment | Where | When |
|---|---|---|
| Statutory Health | `useAssessmentTracking().trackStart()` | Step 0 submitted |
| Labour Code | `trackStart()` | applicability done, first question shown |
| DPDP | `trackStart()` | Step 0 submitted |
| State-wise | `trackStart()` | Step 0 submitted |
| Food Business | `trackStart()` | Step 0 submitted |
| POSH | `useEffect` in `src/app/assessment/posh/page.tsx` | **Bug:** the effect's dependency list includes `phase` and both question indexes, so `assessment_started` re-fires on *every answer* |
| Auto Dealer | `onDetailsSubmit` | details submitted |

No event carries `assessment_slug`, `entry_source`, or the blog post that sent the visitor. Because Next.js client-side navigation does not update `document.referrer`, the previous internal path is not available anywhere today.

## 5. SEO plumbing

| What | Where | State |
|---|---|---|
| Sitemap | `src/app/sitemap.ts` | Includes static pages, 5 calculators, 7 landing pages, all posts (`lastModified` = `lastReviewed ?? date`), `/guides` + 36 state guides |
| robots.txt | `src/app/robots.ts` | Allows `/`, disallows app internals, references the sitemap, explicitly welcomes AI crawlers |
| Site constants | `src/lib/seo/site.ts` (`SITE_URL`, `absoluteUrl`, `DEFAULT_OPEN_GRAPH`) | |
| JSON-LD builders | `src/lib/seo/schema.ts` (`articleSchema`, `breadcrumbSchema`, `faqSchema`, …) rendered by `src/lib/seo/JsonLd.tsx` | |
| Root metadata | `src/app/layout.tsx` (`metadataBase`) | |
| State guides | `/guides/[state]` from `src/lib/content/state-compliance.ts` | |

Post titles: `"<title> | ComplianceCheck"` — 197 of 220 exceed 60 characters (74 post titles exceed 60 on their own). 108 descriptions exceed 155. No missing or duplicate titles/descriptions. Details in `05-meta-audit.md`.

## 6. Existing Professional Tax data (input to Phase 4)

Three places hold PT facts, and they disagree in places:

1. `content/blog/professional-tax-state-wise-guide.mdx` — threshold, annual max and frequency for 18 states; due dates for 5; 9 "no PT" states. No per-state source URLs.
2. `src/lib/calculators/ctc-calculator.ts` `PROFESSIONAL_TAX` — full slab functions per state (used by the CTC and PF/ESI/PT calculators).
3. `src/lib/constants/india.ts` `PT_EXEMPT_STATES` and `src/lib/calculators/payroll-statutory-calculator.ts` `NO_PT_STATES`.

Conflicts found (these states are left **unverified** in Phase 4): Tamil Nadu and Kerala (post: half-yearly threshold; calculator: monthly), Bihar (post: monthly; calculator: annual), Punjab (post: Rs 15,000 threshold and Rs 2,400 cap; calculator: Rs 7,500 threshold), Chhattisgarh (post: no PT; calculator: has slabs). Goa is listed as "no PT" by both, but I'm not confident that's correct, so it's left unverified for you to re-check.

## 7. Routing notes

- `/guides/[state]` is a dynamic route without `dynamicParams = false`; unknown slugs `notFound()`. Static topic-hub folders such as `/guides/labour-codes` take precedence over the dynamic segment, and no state slug collides with a hub slug.
- No redirects or middleware affect `/blog`, `/guides`, `/professional-tax` or `/minimum-wage` (middleware matches `/admin/*` only).
