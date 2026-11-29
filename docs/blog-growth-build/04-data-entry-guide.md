# Adding or verifying state data (Professional Tax and minimum wages)

Two data files power the state pages:

| File | Pages | Published today |
|---|---|---|
| `content/data/professional-tax.json` | `/professional-tax` and `/professional-tax/<state>` | 21 states/UTs |
| `content/data/minimum-wage.json` | `/minimum-wage` and `/minimum-wage/<state>` | none: every entry is `"verified": false` |

**The rule:** a state page goes live only when its entry has `"verified": true` **and** every required field is filled in (listed below). If anything is missing, the page stays hidden and returns 404, and the state stays out of the sitemap. So a half-finished entry can't go live by accident.

After any edit, ask Claude Code (or a developer) to run `npx vitest run tests/unit/state-data-pages.test.ts`, then `npm run lint` and `npm run build`, and push. The page appears on the next deploy.

---

## 1. Professional Tax (`content/data/professional-tax.json`)

Each state is one block inside `"states"`. Find the state by its `"state"` name. Don't change `"state"` or `"slug"`: the slug is the page URL.

| Field | What to put | Required to publish? |
|---|---|---|
| `applicable` | `true` if the state levies PT on salaries, `false` if it doesn't | Yes |
| `slabs` | One row per salary band: `{ "salary": "Rs 7,501 to Rs 10,000 a month", "tax": "Rs 175 a month" }`. Copy the bands exactly as the official schedule states them. | Yes, if `applicable` is `true` |
| `annual_max` | The yearly cap per person, for example `"Rs 2,500"` | Yes, if `applicable` is `true` |
| `frequency` | How often employers pay or file, for example `"Monthly"` or `"Monthly / Annual"` | Yes, if `applicable` is `true` |
| `due_dates` | List of due dates, for example `["15th of the following month"]`. Leave as `[]` if you're not sure: the page then tells readers to check the state portal. | No |
| `employer_registration` | One or two sentences on how an employer registers (certificate names, portal) | No |
| `penalty_summary` | One or two sentences on the penalties. Only include amounts you can see in the official source. | No |
| `source_url` | Link to the **official** source: the state commercial tax / PT department page, the Act, or the notification PDF | Yes |
| `source_name` | What that link is, for example `"Maharashtra GST Department: Profession Tax"` | No (recommended) |
| `effective_date` | Date the current slabs took effect, as `YYYY-MM-DD` | No (recommended) |
| `last_verified` | The date **you** checked the source, as `YYYY-MM-DD`. It's shown on the page as "Last verified". | Yes |
| `verified` | Set to `true` only once you've checked every number against the source | Yes |
| `verification_note` | A private note for yourself. It's never shown on the page. | No |

### What's there now

- **21 published entries** were pre-filled only from the existing post `professional-tax-state-wise-guide` (reviewed 3 July 2026). That post has a threshold, cap and frequency per state, plus due dates for 5 states. It doesn't have the full slab schedule, so these pages show two rows: "Up to Rs X: Nil" and "Above Rs X: PT applies as per the state slab".
  - Their `source_url` currently points to our own guide, because the guide doesn't link to state sources. When you re-verify a state, replace it with the official portal URL, add the full slab rows, and set `effective_date` and `last_verified`.
- **6 states are held back because the repo's own data disagrees.** Each has a `verification_note` explaining the conflict:
  - Tamil Nadu and Kerala: the guide gives a half-yearly threshold, but the calculator applies it per month.
  - Bihar: the guide says monthly; the calculator says annual.
  - Punjab: the guide and the calculator give different thresholds.
  - Chhattisgarh: the guide says no PT; the calculator has slabs.
  - Goa: the guide and the calculator both say no PT, but this hasn't been checked against an official source.
  
  After you resolve one, also fix whichever is wrong: the guide (`content/blog/professional-tax-state-wise-guide.mdx`) or the calculator slabs (`src/lib/calculators/ctc-calculator.ts`, `PROFESSIONAL_TAX`).
- **9 states/UTs** aren't covered by the guide at all: Arunachal Pradesh, Mizoram, Nagaland, Andaman and Nicobar Islands, Chandigarh, Dadra and Nagar Haveli and Daman and Diu, Ladakh, Lakshadweep and Puducherry.

### Where to find official PT sources

- The state's **commercial tax / GST department** website. Most states run PT through it, and the "Acts and Rules" or "Profession Tax" section has the schedule of rates.
- The state's **Profession Tax Act** and its latest amendment (the schedule of slabs sits at the end of the Act).
- The **state gazette notification** for the latest slab change. Use it for `effective_date`.

Don't use payroll-vendor blogs or aggregator sites as the source. They're often out of date, and that's exactly the error these pages are meant to avoid.

### Example: a fully verified entry

```json
{
  "state": "Example State",
  "slug": "example-state",
  "applicable": true,
  "slabs": [
    { "salary": "Up to Rs 10,000 a month", "tax": "Nil" },
    { "salary": "Rs 10,001 to Rs 15,000 a month", "tax": "Rs 150 a month" },
    { "salary": "Above Rs 15,000 a month", "tax": "Rs 200 a month" }
  ],
  "annual_max": "Rs 2,500",
  "frequency": "Monthly",
  "due_dates": ["10th of the following month"],
  "employer_registration": "Register on the state commercial tax portal for a PT registration certificate before deducting PT.",
  "penalty_summary": "Interest is charged on late payment, and a penalty applies for late filing.",
  "source_url": "https://<official state site>/profession-tax",
  "source_name": "Example State Commercial Taxes Department: Profession Tax",
  "effective_date": "2025-04-01",
  "last_verified": "2026-12-05",
  "verified": true,
  "verification_note": null
}
```

(The numbers above are placeholders to show the format. Don't copy them.)

Keep the first slab as `"tax": "Nil"` whenever there's a nil band. The page and the `/professional-tax` list read the "applies above" threshold from that row.

---

## 2. Minimum wages (`content/data/minimum-wage.json`)

All 36 entries start empty and unpublished. Minimum wages are usually revised twice a year (many states revise the variable dearness allowance in April and October), so the dates matter as much as the rates.

| Field | What to put | Required to publish? |
|---|---|---|
| `rates` | One row per category (and zone, if the state splits by zone): `{ "category": "Unskilled", "zone": "Zone I", "daily": 512, "monthly": 13312 }`. Numbers only, no "Rs" and no commas. Include `daily`, `monthly`, or both, exactly as the notification gives them. | Yes: at least one row, and every row needs `daily` or `monthly` |
| `includes_vda` | `true` if the figures already include VDA, `false` if VDA is paid on top, `null` if the notification doesn't say | No |
| `effective_date` | Date the rates take effect, as `YYYY-MM-DD` | Yes |
| `next_revision_expected` | When you expect the next revision, as `YYYY-MM-DD` (for example the next 1 April or 1 October) | No (strongly recommended) |
| `notification_title` | The notification's title or number | No (recommended) |
| `source_url` | Link to the official notification (state Labour Department site or gazette) | Yes |
| `last_verified` | The date you checked, as `YYYY-MM-DD` | Yes |
| `verified` | `true` once every rate matches the notification | Yes |
| `verification_note` | Private note, never shown | No |

`/minimum-wage` itself stays hidden until at least one state is published.

### Where to find official minimum wage sources

- The state **Labour Department / Labour Commissioner** website, usually under "Minimum Wages" or "Notifications".
- The state **gazette**, for the notification PDF.
- For central-sphere establishments, the **Chief Labour Commissioner (Central)** VDA notifications.

### Keeping it current

Put a calendar reminder for each `next_revision_expected` date. When a state revises its rates, update `rates`, `effective_date`, `next_revision_expected`, `source_url`, `notification_title` and `last_verified` together. If you can't re-verify a state in time, set `"verified": false`: the page comes down instead of showing stale wages.
