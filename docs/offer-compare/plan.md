# Offer comparison inside the CTC calculator — decisions (Phase 0, 2026-12-05)

Agreed with Amol before any code was written.

- **Where:** a feature of the existing free CTC calculator (`/calculator/ctc`), not a separate site. The calculator is rebuilt on a new engine (the old one still used FY 2024-25 new-regime slabs) and gets a "Compare offers" toggle (2–4 offers).
- **Engine:** `src/lib/calculators/offer-compare/` — pure functions, no React, no network. Every number lives in `rules/in-2026-27.json` with source, note and status (`verified` / `disputed` / `unverified`). Next tax year = a new JSON file.
- **Rule fixes:** JSON only (redeploy to publish). No Supabase `rule_sets` table — that would be a 6th anon-readable table (see CLAUDE.md §8).
- **Comparison basis:** each offer over 12 months from the joining date ("Year 1", with one-time items and the PF ceiling in force each month) and the 12 months after ("Steady state"). Each view is taxed as one tax year under the 2026-27 rules.
- **Buckets:** Cash = in-hand + meal card + reimbursements; At-risk = variable, joining/retention bonus; Locked = own + employer PF, employer NPS, gratuity; Paper = ESOP/RSU after haircut. Insurance and car lease are shown as "benefit, not cash".
- **Age band:** used for 80D only; old-regime slabs are the below-60 slabs.
- **FAQ / what's new:** FAQ sections on each tool page; "what's new for 2026-27" as a blog post. `/methodology` is its own page.
- **Analytics:** reuse the site's PostHog provider, consent and `/ingest` proxy. Events are prefixed `offer_` and go through the whitelist wrapper in `src/lib/analytics/offer-compare-events.ts`.
- **Newsletter:** skipped.
- **Login / save:** still open (see Phase 1 report).
- **No new npm packages.**

## Known legal edge cases (tests document them)

- Marginal relief caps *tax* at the income above the threshold, but 4% cess is added on top, so just above Rs 12 lakh (new regime) and each surcharge threshold, earning Rs 100 more can leave you up to Rs 4 worse off.
- The old regime has no marginal relief at its Rs 5 lakh rebate limit: Rs 10 over it costs the full Rs 12,500 rebate.
