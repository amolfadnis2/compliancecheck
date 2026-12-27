# Why Choose ComplianceCheck Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tell visitors, at each step to payment, why to use ComplianceCheck alongside their CA and instead of only ChatGPT, after making the claim behind it true.

**Architecture:** Stage 1 corrects the law references in the report data and guards them with one test. Stage 2 adds one copy module and one presentational block, reused by the homepage and the 8 landing pages, with small copy edits elsewhere. Stage 3 adds one line to the payment step.

**Tech Stack:** Next.js App Router, TypeScript, Tailwind + landing CSS module, vitest (node environment).

**Spec:** `docs/superpowers/specs/2026-12-27-why-choose-us-design.md`

## Changes from the spec found while planning

1. **Not every gap is a legal one.** Some DPDP and POSH items cite best practice. The claim becomes "names the law behind each **legal** gap", and best-practice items must say "Good practice". This replaces "every gap" wherever the spec's copy says it.
2. **Auto Dealer prints internal notes.** Its paid report shows sources such as "Research §4.2, Payment of Bonus Act 1965 §10". Task 5 cleans them.

## Global Constraints

- One pull request per stage, targeting `master`. Stage 2 does not merge before stage 1. Stage 3 waits for 10 further real contact-step views.
- Never claim or imply a CA, CS or lawyer reviewed the content. Name no other firm. No competitor prices, AI error rates or compliance statistics.
- Never say the free summary shows section-level citations.
- Prices come from `ASSESSMENT_PRICES`, dates from `getLastReviewedLabel`, samples from `getSampleReportPath`. Hardcode none.
- Escape apostrophes in JSX. Every commit passes `npm run lint`, `npm run build` and `npx vitest run`.
- No new analytics events, no database changes.
- Change a law reference only against official text (Gazette, India Code, ministry PDF). If it cannot be read, remove the unconfirmed part; never fill it from a Bill or a legal blog.
- If a wrong reference shows a question or its scoring is wrong, stop and ask the owner.
- Do not bump `ASSESSMENT_LAST_REVIEWED`: this is a references-only pass.

## Review Focus

1. Auto Dealer has no sample report: the block shows no sample link and no empty separator (Task 6).
2. A price change must reach Google descriptions and the homepage stat without a copy edit (Tasks 7, 8).
3. A CA filling in for a client must not see "so your CA can check it" (Task 11).
4. Dark theme on the homepage and blog: new text stays readable (Tasks 8, 10).
5. Auto Dealer rows saved before Task 5 still hold "Research §…" in `gap_analysis`: the report must not print it (Task 5).

---

## Stage 1: make the claim true

### Task 1: Reference guard, and Statutory Health, State-wise and Labour Code references

**Files:**
- Create: `tests/unit/law-references.test.ts`
- Modify: `src/lib/pdf/statutory-health-compliance-rules.ts` (12 refs), `src/lib/pdf/state-wise-compliance-rules.ts` (45), `src/lib/assessments/labour-code-rules.ts` (31), and their `legislation` entries in `src/lib/pdf/report-configs.ts`

**Interfaces:**
- Produces: in the test file, `REPLACED_ACTS: { act: RegExp; replacedBy: RegExp }[]`, `EXCEPTIONS: Record<string, string>` (rule id to reason) and `checkRules(rules: Record<string, { governmentRef: string }>): string[]` returning the offending rule ids. Tasks 2 to 4 add their rule sets to it.

- [ ] **Step 1: Confirm the repeal lists** in the official Code texts (`LABOUR_CODE_TEXT` in `src/lib/constants/official-links.ts`): Code on Wages s.69, Social Security s.164, OSH s.143, IR s.104, including what each savings clause keeps alive and for how long, and the commencement notifications for the sections cited.
  Already read (Social Security Code s.164(2)(b)): the EPF Scheme 1952, EPS 1995, EDLI Scheme 1976 and the ESI rules and regulations stay in force for one year from the Code's commencement. With commencement on 21 Nov 2025, that year has ended, so a lone reference to them also needs its 2026 replacement. Confirm the commencement date from the notification, and treat them like replaced Acts in the test. The calculators and blog posts that mention them are outside this plan; list them in the pull request.
- [ ] **Step 2: Write the failing test.** `REPLACED_ACTS` covers the Acts those lists confirm (expected: Payment of Wages, Minimum Wages, Payment of Bonus, Equal Remuneration; EPF, ESI, Gratuity, Maternity Benefit, Employees' Compensation; Factories, Contract Labour; Industrial Disputes, Standing Orders, Trade Unions), each with its Code as `replacedBy`.

```ts
it.each(RULE_SETS)('%s: no replaced Act without its current law', (_name, rules) => {
  expect(checkRules(rules)).toEqual([])
})
it('flags a lone replaced Act', () => {
  expect(checkRules({ x: { governmentRef: 'Payment of Gratuity Act 1972, Section 4' } })).toEqual(['x'])
})
```

- [ ] **Step 3: Run** `npx vitest run tests/unit/law-references.test.ts`. Expected: FAIL, listing at least the s.4A gratuity rules in Statutory Health and State-wise.
- [ ] **Step 4: Check all 88 references** in the three files, not only the failing ones, and correct them. Record each change as `rule id | old | new | official source and section` for the pull request.
- [ ] **Step 5: Run** the full test suite, lint and build. Expected: PASS. `law-changes-2026.test.ts` and `report-adapters.test.ts` must pass unedited.
- [ ] **Step 6: Commit** "Correct replaced law references in the labour assessments".

### Task 2: Food Business references

**Files:** Modify `src/lib/pdf/food-business-compliance-rules.ts` (68 refs), `tests/unit/law-references.test.ts`

- [ ] **Step 1:** Add `FOOD_COMPLIANCE_RULES` to `RULE_SETS`. Run the test. Expected: FAIL, including the lone "Payment of Gratuity Act 1972, Section 4".
- [ ] **Step 2:** Check and correct all 68 against official text, recording changes as in Task 1.
- [ ] **Step 3:** Full tests, lint, build pass. Commit "Correct law references in the Food Business report".

### Task 3: DPDP and POSH references

**Files:** Modify `src/lib/pdf/dpdp-compliance-rules.ts` (38 refs), `src/lib/assessments/posh/posh-compliance-rules.ts` (46), `tests/unit/law-references.test.ts`

`posh-compliance-questions.ts` holds an unused second copy of the POSH rules. Leave it and mention it in the pull request.

- [ ] **Step 1: Add a failing test:** every DPDP and POSH `governmentRef` matches `/Section|Rule|Schedule/` or starts with `Good practice`; none matches `/best practice|OWASP/i`.
- [ ] **Step 2:** Rewrite items with no legal basis as `Good practice` or `Good practice (supports <Act>, Section <n>)`; drop section numbers that do not say what the rule claims. Check the remaining references against the DPDP Act 2023, DPDP Rules 2025, POSH Act 2013 and POSH Rules 2013.
- [ ] **Step 3:** Full tests, lint, build pass. Commit "Separate legal duties from good practice in DPDP and POSH reports".

### Task 4: GST references

**Files:** Modify `src/lib/assessments/gst-compliance-rules.ts` (32 refs), `tests/unit/law-references.test.ts`

- [ ] **Step 1:** Add a test that every GST `governmentRef` matches `/Section|Rule|Notification/`.
- [ ] **Step 2:** Check all 32 against the CGST / IGST Acts, Rules and notifications on the CBIC site; correct and record.
- [ ] **Step 3:** Full tests, lint, build pass. Commit "Check GST report law references".

### Task 5: Auto Dealer sources

**Files:**
- Modify: `src/lib/assessments/auto-dealer/phase-2-statutory.ts` to `phase-6-data-corporate.ts` (100 `source` values), `src/lib/pdf/auto-dealer-report.ts`, `src/app/assessment/auto-dealer/results/[id]/page.tsx`
- Create: `src/lib/assessments/auto-dealer/source-label.ts`
- Test: `tests/unit/auto-dealer-sources.test.ts`

**Interfaces:**
- Produces: `cleanSource(source: string): string`, which removes a leading internal research prefix. Used at the 3 places the PDF prints `gap.source` and the one place the results page does, so rows already saved print cleanly.

- [ ] **Step 1: Write the failing tests**

```ts
expect(cleanSource('Research §4.2, ESI Act 1948 §2A')).toBe('ESI Act 1948 §2A')
expect(cleanSource('Research §4.8 / §6, PIB PRID 2164587 (22 Sep 2025)')).toBe('PIB PRID 2164587 (22 Sep 2025)')
expect(cleanSource('Research §9.6 (flag), CGST Act §17(5)')).toBe('CGST Act §17(5)')
expect(cleanSource('Research §6 (HSRP retro-fit), MV Act §41')).toBe('MV Act §41')
expect(cleanSource('ESI Act 1948 §2A')).toBe('ESI Act 1948 §2A')
```

  Also: no question's `source` contains `Research`; every `source` names an Act, Code, Rules, Regulations, notification or guideline, or starts with `Good practice`; and `checkRules` from Task 1 applied to `{ governmentRef: source }` returns `[]`. Move `REPLACED_ACTS` and `checkRules` to `tests/utils/law-references.ts` so both files import them.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Add `cleanSource`, use it at the 4 print sites, then check and correct all 100 sources against official text. Website-only sources (`bncap.in`, `righttorepairindia.gov.in`) get their legal basis or `Good practice`.
- [ ] **Step 4:** Full tests, lint, build pass. Generate one Auto Dealer PDF and confirm that no page contains "Research".
- [ ] **Step 5:** Commit "Remove internal notes from Auto Dealer sources", then open the stage 1 pull request with the full table of changed references.

---

## Stage 2: say it

### Task 6: Copy module and shared block

**Files:**
- Create: `src/lib/content/why-us.ts`, `src/components/site/WhyChooseUs.tsx`
- Test: `tests/unit/why-us.test.ts`

**Interfaces:**
- Produces:
  - `WHY_US_HEADING = 'Why not just ask my CA or ChatGPT?'`
  - `LAW_LINE = 'The full report names the law behind each legal gap, so you or your CA can check it.'`
  - `whyUsItems(type?: AssessmentType): { title: string; body: string }[]` (no `type` = homepage)
  - `whyUsLinks(type?: AssessmentType): { label: string; href: string; external: boolean }[]`
  - `lowestReportPriceINR(): number`
  - `<WhyChooseUs type?: AssessmentType containerClassName?: string />`, a server component that also works inside the client homepage

- [ ] **Step 1: Write the failing tests:** for each of the 8 types and the homepage, 4 items titled `Your CA`, `ChatGPT`, `Check us`, `What it isn't`; every CA body starts `Keep them.`; the 9 CA bodies equal the spec's table; no body matches `/Deloitte|EY\b|reviewed by|lawyer appointment/`; `whyUsLinks(AUTO_DEALER)` has no sample link and the other 7 do; all include `/about`; `lowestReportPriceINR()` equals the minimum of `ASSESSMENT_PRICES` / 100.
- [ ] **Step 2:** Run. Expected: FAIL (module missing).
- [ ] **Step 3: Implement.** CA bodies verbatim from the table in spec section 4, stage 2a. The other bodies:
  - ChatGPT: "Good for questions you know to ask. This asks the ones you might miss, using the same checklist every time."
  - Check us: `LAW_LINE`
  - What it isn't: "A self-assessment, not legal advice. It doesn't file returns or represent you."

  The block shows the links below the items, plus "Content last reviewed [date]" as text on assessment pages only. Links: "See a sample report" (new tab), "Who built this".
- [ ] **Step 4:** Tests, lint, build pass. Commit "Add the why-choose-us block".

### Task 7: Landing pages

**Files:**
- Modify: the 8 `src/app/assessments/landing/*/page.tsx`
- Create: `src/components/site/LandingFaqs.tsx`
- Modify: `src/lib/content/why-us.ts`
- Test: `tests/unit/why-us.test.ts`

**Interfaces:**
- Consumes: `<WhyChooseUs type containerClassName />`
- Produces: `<LandingFaqs type: AssessmentType containerClassName?: string />`, reading `getAssessmentMeta(type).faqs`; `landingDescription(type: AssessmentType): string`

- [ ] **Step 1: Write the failing tests:** `landingDescription(type)` is at most 155 characters for all 8, contains the formatted price from `ASSESSMENT_PRICES`, and ends `names the law behind each legal gap.`; each landing page's source contains `<WhyChooseUs` before `<LandingPricingCard` before `<LandingFaqs`, and `description: landingDescription(`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement** `landingDescription` as `{intro} Free summary. Full report {price} names the law behind each legal gap.` with these intros:

| Type | Intro |
|---|---|
| Statutory Health | Check PF, ESI, Professional Tax, gratuity and bonus in 12 yes/no questions. |
| Labour Code | Check your readiness for the 4 Labour Codes, in force since 21 Nov 2025. |
| DPDP | 45-question DPDP Act gap assessment: consent, rights, security and breaches. |
| State-wise | See which state rules apply: Professional Tax, LWF, Shops & Establishments. |
| Food Business | Check FSSAI, Fire NOC, liquor licence, GST and labour for your food business. |
| POSH | Check your POSH committee, policy, training, complaints and annual report. |
| Auto Dealer | For 2W and 4W dealers: trade certificate, GST, labour and workshop rules. |
| GST | Check GST registration, e-invoice, ITC and IMS, reverse charge and returns. |

  Replace only the top-level `description`; titles and Open Graph text stay. FAQs are a `<dl>` under "Frequently asked questions" with no extra JSON-LD, because `<LandingSchema>` already sends it.
- [ ] **Step 4:** Tests, lint, build pass. Check all 8 pages in a browser at 390 px and 1280 px: nothing scrolls sideways, and Auto Dealer shows no sample link. Commit "Show why-choose-us and FAQs on the assessment pages".

### Task 8: Homepage

**Files:** Modify `src/app/HomePageClient.tsx`; test `tests/unit/why-us.test.ts`

- [ ] **Step 1: Write the failing test** on the page source: `<WhyChooseUs` comes after `<AssessmentsSection />` and before `<FreeToolsSection />`; `MethodologySection`, `average to complete` and `No lawyer appointment needed` are absent; `lowestReportPriceINR(` is present.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement:** replace `MethodologySection` with the block in its new position, keeping "Built and maintained by a solo founder in Pune." and the About link; hero sentence "Check it yourself, or hand it to your CA."; headline ending "in about 15 minutes"; last stat `{ stat: formatPrice(lowestReportPriceINR()), label: 'full reports from' }`.
- [ ] **Step 4:** Tests, lint, build pass. Check light and dark themes at both widths. Commit "Move the why-choose-us message up the homepage".

### Task 9: "How it works" order and time claims

**Files:** Modify `src/app/how-it-works/page.tsx`, `src/app/how-it-works/layout.tsx`, `src/lib/seo/site.ts`; test `tests/unit/why-us.test.ts`

- [ ] **Step 1: Write the failing test:** in the page source, these headings appear in this order: "Tell Us About Your Business", "Answer Yes/No Questions", "Tell Us Where to Send Your Report", "See Your Free Summary", "Pay Only for the Full Report", "Download Your PDF Report"; neither file contains `under 10 minutes` or `4 simple steps`; `site.ts` says `in about 15 minutes`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** Step 1's example card keeps employee count, industry and state; contact name, company and email move to the new step 3. Time wording: "Most take 5 to 15 minutes". Page descriptions list the six steps in order, without a step count.
- [ ] **Step 3b (added after the stage 1 review):** two live sentences promise more than the reports give. In `src/components/results/assessment-summary.tsx`, "cites the exact section behind each gap" becomes "names the law behind each legal gap". In `src/app/about/page.tsx`, "every gap in a paid report cites the act, section or rule it comes from" becomes "every legal gap in a paid report names the law it comes from", and "the EPF and ESI Acts" becomes "the PF and ESI rules". Test both first.
- [ ] **Step 4:** Tests, lint, build pass. Browser check at both widths. Commit "Put the free summary before payment on How it works".

### Task 10: Blog card, comparison post, llms.txt

**Files:** Modify `src/components/site/AssessmentCTA.tsx`, `content/blog/ca-vs-labour-consultant-vs-compliance-platform-who-does-what.mdx`, `src/app/llms.txt/route.ts`; test `tests/unit/why-us.test.ts`

- [ ] **Step 1: Write the failing tests:** `AssessmentCTA.tsx` uses `LAW_LINE` exactly once, after the `variant === 'inline'` branch; the post contains `Often a subscription; ComplianceCheck is pay per report` and still has `lastReviewed: "2026-07-29"`; the `GET()` body of `llms.txt` contains `## How it compares` and all 4 homepage items.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** The end card shows `LAW_LINE` between its list and its button. `llms.txt` prints `whyUsItems()` as bullets after the opening paragraphs.
- [ ] **Step 4:** Tests, lint, build pass. Check one blog post in light and dark. Commit "Carry the message to the blog card and llms.txt", then open the stage 2 pull request.

---

## Stage 3: payment step

Start only when `contact_step_viewed` shows 10 further real visitors after the 25 Dec change went live.

### Task 11: One line at checkout

**Files:** Modify `src/components/results/payment-gate.tsx`, `src/components/results/assessment-summary.tsx`, `src/app/assessment/posh/page.tsx`, `src/app/assessment/auto-dealer/results/[id]/page.tsx`; test `tests/unit/why-us.test.ts`

**Interfaces:**
- Produces: `PaymentGate` prop `isPartner?: boolean` (default `false`); `CHECKOUT_LAW_LINE = 'Each legal gap names the law behind it, so your CA can check it.'` in `why-us.ts`

- [ ] **Step 1: Write the failing test:** `payment-gate.tsx` renders `CHECKOUT_LAW_LINE` only behind `!isPartner`, and all 3 `<PaymentGate` call sites pass `isPartner=`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** The line sits under the sample link, or in its place for Auto Dealer. Call sites pass `Boolean(...)` of the `preparedBy` value they already have.
- [ ] **Step 4:** Tests, lint, build pass. Check checkout as a normal buyer and in partner mode. Commit "Say at checkout that a CA can check the report" and open the stage 3 pull request.

## After release

Four weeks after stage 2 ships, compare with the 7 days to 25 Dec 2026 (9 blog card clicks, 5 assessment page views, 6 real starts) in the weekly growth log. Read it as a direction, not proof.
