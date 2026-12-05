# Professional Tax slab verification worksheet (GSC fix #9)

The `/professional-tax/<state>` pages for the states below rank at positions 17–70. The main content gap is the
slab table: each page shows just two rows ("Up to Rs X: Nil" and "Above Rs X: PT applies as per the state slab").
The full slab rows can't go live until someone checks them against the official state source
(see `docs/blog-growth-build/04-data-entry-guide.md`). These are the slabs the **CTC calculator already applies**
(`src/lib/calculators/ctc-calculator.ts`). Check each one against the official schedule, then copy the
confirmed rows into `content/data/professional-tax.json` (`slabs`, `source_url`, `effective_date`, `last_verified`).

| State | GSC impressions (90d) | Calculator slabs (monthly salary → PT a month) | Check against |
|---|---:|---|---|
| Assam | 100 (incl. "commercial tax assam" 63+19) | ≤10,000 nil · 10,001–15,000 Rs 150 · 15,001–24,999 Rs 180 · ≥25,000 Rs 208 | Assam Taxation dept (Assam Professions, Trades, Callings and Employments Taxation Act schedule) |
| Andhra Pradesh | 81 | ≤15,000 nil · 15,001–20,000 Rs 150 · >20,000 Rs 200 | AP Commercial Taxes dept, PT schedule |
| Telangana | 12 | ≤15,000 nil · 15,001–20,000 Rs 150 · >20,000 Rs 200 | Telangana Commercial Taxes dept, PT schedule |
| West Bengal | 15 | ≤10,000 nil · 10,001–15,000 Rs 110 · 15,001–25,000 Rs 130 · 25,001–40,000 Rs 150 · >40,000 Rs 200 | WB Directorate of Commercial Taxes (wbcomtax), PT schedule |
| Gujarat | 14 | ≤12,000 nil · >12,000 Rs 200 | Gujarat Commercial Tax dept, PT schedule |
| Madhya Pradesh | 13 | ≤18,750 nil · 18,751–25,000 Rs 125 · 25,001–33,333 Rs 166 · >33,333 Rs 208 (annual slabs ÷ 12; the 12th month is adjusted) | MP Commercial Tax dept, PT schedule |
| Karnataka | 5 | ≤24,999 nil · ≥25,000 Rs 200 (check the February adjustment to reach Rs 2,500 a year) | Karnataka Commercial Taxes dept, PT schedule |

Also note for Assam: people search "commercial tax assam" (63 impressions, position 6.2) and "professional tax assam login".
In Assam, PT is run by the state Taxation department, which also handles VAT/GST. Once verified, set `source_name` to that
department's name so the page answers this query.

After editing the JSON: `npx vitest run tests/unit/state-data-pages.test.ts`, `npm run lint`, `npm run build`.
