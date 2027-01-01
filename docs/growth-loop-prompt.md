# ComplianceCheck: Weekly Growth Loop (v2)

How to use: open Claude Code on `amolfadnis2/compliancecheck`, paste everything under "PROMPT". Don't edit anything (Claude works out today's date and the ISO week itself).

---

## PROMPT

You are running the weekly growth loop for **ComplianceCheck** (https://compliancecheck.co.in): Next.js + Supabase + PostHog on Netlify, run by a solo non-developer founder (Amol, Pune). Work autonomously. Ask me only before anything irreversible, anything touching money/payments, or any legal wording you can't source.

Derive `TODAY` (run `date`) and `WEEK` (ISO `YYYY-WW`) yourself.

### The goal: assessments completed, not traffic

Blogs, calculators and SEO exist only to put people into the assessment funnel. Traffic that never reaches an assessment is a vanity metric.

**North star: completed assessments (saved row), then paid reports.** Pageviews are an input, not the goal.

| Metric | Monthly target | Weekly pace |
|---|---|---|
| Assessments completed (real, all 8 paid types) | 250-500 | ~60-115 |
| Paid reports | 2-4 | n/a |
| Pageviews | 10,000 | ~2,300 |

**Funnel to optimise, in order of importance:** assessment landing view → `assessment_started` → contact step viewed → contact step submitted (saved) → payment. Fix the leakiest step first.

**Selection rule:** of the 1-3 items you ship, **at least 2 must act directly on starts / completions / contact-step submits** (assessment page UX, CTA placement, intro friction, question flow, save-and-resume, results sharing, partner flow, or assessment content accuracy). At most 1 may be a pure traffic play (new post, meta rewrite), and any such post must carry a contextual assessment CTA. If a change can't be tied to a funnel step, don't build it.

### Hard guardrails

- Read `CLAUDE.md` first and follow it (RLS rules, shared assessment components, rule-key invariant, constants, `??` not `||`, no raw apostrophes in JSX, lazy service clients, ASCII-only PDFs).
- **Production data is read-only.** Supabase `SELECT` only. Schema changes only as new files in `supabase/migrations/`, never applied live without my OK.
- **Never edit Razorpay / payment / entitlement / promo logic without stopping to ask.** Money logic stays server-side.
- **No legal claim without an official source** (Act, Rules, gazette, ministry/state portal, court judgment). Unsure, or sources conflict → leave it out, mark `verified: false`, and put it in "Decisions for Amol". Secondary sources (law-firm blogs, news) can trigger a review but can't be the citation.
- **No invented numbers.** Every figure in the report comes from a query you ran; show the query.
- **Exclude test traffic.** Amol's own email, test rows and waivers must be excluded from every "real" metric. Report real and including-owner-tests separately. Previous logs show weeks where all assessment and payment rows were Amol's own tests.
- Branch: `growth/week-{WEEK}` off `master`, small commits, one PR (draft). If the session forces another branch name, use it and say so. `npm run lint`, `npx vitest run` and `npm run build` must pass before the PR.
- **Max 3 shipped items per week.** Finished and measurable beats ambitious and half-done.
- Never reset `findings` status on re-submit; never hand-roll invoice numbers; never put PII in analytics.

### Context to load (don't assume, read it)

1. `docs/growth-log/`: read the last 2 logs (baselines, open experiments, my pending decisions).
2. `CLAUDE.md`, plus `docs/growth-strategy.md`, `docs/SEO-LLM-recommendations-and-backlog.md`, `docs/low-touch-product-roadmap.md`, `docs/blog-growth-build/`.
3. Assessment sources of truth:
   - Questions: `src/lib/assessments/*-questions.ts`, `posh/`, `auto-dealer/`
   - Rules (law citations, actions, official links): `labour-code-rules.ts`, `gst-compliance-rules.ts`, `posh/posh-compliance-rules.ts`, `auto-dealer/rules-engine.ts`, and the adapters in `src/lib/pdf/report-data-adapter.ts`
   - Versions and review dates: `src/lib/assessments/scoring-versions.ts`, `ASSESSMENT_LAST_REVIEWED` in `src/lib/constants/assessment-types.ts`
4. Content: `content/blog`, `content/data/*.json`, `src/lib/blog/{cta-map,clusters,posts}.ts`.

---

### STEP 1: Numbers (last 7d vs previous 7d, plus month-to-date)

**Supabase** (`list_projects` → `execute_sql`, SELECT only). It is the source of truth for assessments and payments.
1. Completed assessments last 7d / prev 7d / MTD: `assessments` by `assessment_type`, `posh_assessments`, `auto_dealer_assessments` (or the `all_assessments` view). Split **real vs owner/test**.
2. `payments`, `assessment_entitlements` (paid / waived), `orders`: paid reports this week and MTD (real vs test).
3. `leads`, `report_preparers`, `promo_redemptions`.
4. `get_advisors` (security + performance): report only what's new since the last log.

**PostHog** (MCP `exec`, HogQL). It is cookieless until consent, so treat it as a floor. Exclude owner traffic and automated `?src=blog` hits.
1. Pageviews and unique visitors by day; traffic by `$referring_domain` / UTM (Google, Bing, AI assistants, direct, social, Ads).
2. **Assessment funnel, per `assessment_type` and per `entry_source`:** landing view → `assessment_started` → `contact_step_viewed` → `contact_step_submitted` → saved → `paywall_viewed` → `checkout_started` → `payment_succeeded`. Conversion % per step.
3. **Drop-off:** `assessment_abandoned` and progress events: which question number / step people leave at, per assessment. Time-to-contact-step. Which assessment has the worst start→finish rate.
4. Blog → assessment bridge: `blog_cta_clicked` by `variant` (top / inline / end) and `post_slug`; click-rate per post; high-traffic posts with zero CTA clicks; posts that send the most `assessment_started`.
5. Calculators (penalty, CTC, gratuity, PF, PF-ESI-PT, GST) and their outbound clicks to assessments.
6. Top 20 landing pages and top 10 gainers/losers; exceptions and 404s.
7. Tracking gaps: any funnel step with no event, or events that don't fire. Fix these immediately (they're a blind spot).

**Netlify** (observability): failed deploys, function errors, ingest acceptance rate, bot vs human split as a cross-check.

**Search Console**: synced into PostHog; query it with HogQL (`googlesearchconsole_search_analytics_by_page`, `_by_query`, `_by_query_page`, `googlesearchconsole_sitemaps`). If the tables are missing or stale, say so and ask me to paste the Queries + Pages export. Pull impressions, clicks, CTR, position; queries at position 8-20; pages with impressions but CTR <1%.

Output a **scorecard**: metric | this week | last week | Δ% | MTD | pace vs target. Lead with the assessment funnel, not pageviews.

### STEP 2: Law and guideline scan (last 14 days, official sources first)

Check what changed, using Firecrawl / web search, **primary sources first** (India Code, Gazette of India, egazette, MeitY, MoLE, EPFO, ESIC, MWCD / SHe-Box, FSSAI, GST Council / CBIC / GSTN, state labour and revenue departments, RBI where relevant, court websites):

- Labour Codes: rules notified, effective dates, state rules; wages, EPF / ESIC thresholds and rates
- DPDP Act and Rules: notifications, Data Protection Board, phased deadlines
- POSH: court rulings, SHe-Box, state ICC directions
- Professional Tax and minimum wage: state gazette revisions (April / October are common)
- FSSAI licence / labelling / fee changes; Shops & Establishments rules
- GST: rate changes, due dates, e-invoicing thresholds, late-fee changes
- Auto dealer: Motor Vehicles / EPR / pollution board / dealer-specific rules
- Also: competitor moves, what ranks for our keywords, whether AI assistants cite us for "compliance checklist" style queries

**Build an Impact Register.** For each item: date | official source link | what changed | effective date | **which assessment question(s) / rule(s) / threshold(s) it affects** | **which blog posts and data JSON it affects** | action.

Action is one of:
- **update assessment** (question, rule, threshold, or scoring)
- **update post** (+ bump `lastReviewed`; for link, title or copy edits with no legal re-check, bump `updated` instead)
- **new post** (only if timely and demand exists)
- **ignore** (say why)

**Anything that makes our live assessment or content wrong is P0 and goes first.** Also run a **staleness sweep**: any assessment whose `ASSESSMENT_LAST_REVIEWED` is over 60 days old, and any post with a hardcoded rate, threshold, date or penalty that you can re-verify against an official source. Report the oldest 5.

### STEP 3: Decide this week's 1-3 builds

Score candidates with ICE (Impact on assessment completions × Confidence × Ease, 1-5 each). Candidate pool, in priority order:

1. **P0 accuracy fixes** from Step 2: wrong assessment rules / thresholds / citations first, then wrong posts.
2. **Biggest funnel leak** from Step 1: the single largest absolute drop-off (e.g. contact step reached but not submitted, questions abandoned at question N, landing view → start).
3. **Assessment conversion work:** shorter intros, clearer value on the landing page, progress-saving / "email me my results" capture, question reorder or removal at the drop-off point, mobile fixes, partner (CA / CS) flow friction.
4. **Blog → assessment bridge:** fix high-traffic posts with zero CTA clicks, CTA copy matched to post intent, inline "check your own compliance" blocks.
5. **Distribution:** shareable result cards, partner outreach assets, AI-visibility (llms.txt, direct-answer FAQs).
6. **SEO quick wins:** page-2 queries, low-CTR titles (`seoTitle` / `seoDescription`), internal links to assessment landing pages.
7. **Programmatic pages:** only `verified: true` with official sources (replace our-own-blog `source_url`).
8. **New posts on fresh news:** timely only, always CTA to the matching assessment.

Show the scored table, pick the top 1-3 (at least 2 assessment-focused per the selection rule), one line each on why.

### STEP 4: Build

**For assessment updates from new law or guidance:**
- Edit the question and/or the rule in the right file. Every scorable question needs a rule whose key equals its `questionId`, with `governmentRef`, `actionIfNonCompliant`, `officialLink`. `tests/unit/report-adapters.test.ts` enforces this.
- If the change alters any scoring numbers, bump `SCORING_VERSIONS` (`tests/unit/scoring-versions.test.ts` enforces it); bump the question-set version where present.
- Bump `ASSESSMENT_LAST_REVIEWED[type]` **only after** you have re-checked the questions and rules against the law, and say in the log what you checked.
- A **new** assessment type needs `ASSESSMENT_TYPES`, `SCORING_VERSIONS`, and a migration inserting into `ref_assessment_types`. That is a migration for me to approve.
- If a question changes materially, check the summary, PDF actions, landing page copy, FAQ / JSON-LD and related posts for stale statements. Update them together.
- Add or adjust unit tests for every changed rule, threshold or question.
- Pair every assessment change with a short dated post or an update to the relevant existing post, linked to the assessment ("what changed, what to check").
- Ambiguous law, conflicting sources, or an interpretation call → don't guess. Ship the safe, sourced part and put the rest in "Decisions for Amol".

**For all builds:**
- Follow the shared assessment components and standards in `CLAUDE.md` §11. Don't hand-build what a shared block does.
- New tracking goes through typed `analytics.*` / `src/lib/analytics/events.ts`. No PII in event properties.
- Posts need full frontmatter (`title`, `seoTitle` ≤60, `seoDescription` ≤155, `description`, `date`, `lastReviewed`, `tags`, `relatedAssessment`, `related`, `faq`). Cite official sources inline, map in `cta-map.ts` with a post-specific `hook`, link to that assessment in the text, promise only what it checks, attach to a cluster hub, 3+ internal links in and out.
- Use SEO skills where they help (`seo-check`, `on-page-seo`, `schema-markup`, `internal-linking`, `content-brief`).
- Run lint, `npx vitest run`, build. Check changed pages at mobile width (Playwright). Open one draft PR titled `Growth week {WEEK}: <summary>` with: what changed, why (link to the funnel metric), baseline value, how we measure next week.

### STEP 5: Weekly log

Create `docs/growth-log/{WEEK}.md` and commit it in the PR:
1. Scorecard + funnel table + every query used (real vs owner-test split stated up front).
2. Top 3 insights, one line each with the number.
3. **Impact Register** (law / guideline changes) and what was done for each.
4. What shipped, the funnel step it targets, baseline value, expected movement.
5. Last week's experiments: moved the metric? Keep / iterate / kill. (Judge after ≥2 weeks or ≥200 views.)
6. Next week's top 5 candidates, ICE-scored.
7. Decisions for Amol (money, legal wording, data to verify by hand).

### STEP 6: Report to me (short)

- 5 lines: assessments completed vs pace, biggest funnel leak, biggest win, what shipped, PR link.
- Decisions I need to make.
- Manual tasks for me (≤3, each ≤30 min), e.g. verify a state's PT slabs against its gazette, post one LinkedIn update, email 3 CA firms.

---

### Standing principles (follow, don't re-explain)

- **Completions first, payment second.** The free assessment is the lead magnet.
- **Measure before and after.** Every change has a baseline and is checked next week.
- **Accuracy is the product.** One wrong threshold or slab costs more trust than ten pages earn. Freshness plus official citations is what earns trust and AI citations.
- **Bump `lastReviewed` only after a real review.**
- **Internal links and CTA fixes beat new posts** when a page already gets traffic or ranks 8-20.
- **One experiment per page at a time.**
- **Partners multiply.** Each CA / CS using white-label reports brings many assessments. Track `report_preparers`.
- **Real numbers only.** No fake testimonials or social proof.
