# Blog review: assessments, search titles, sitemap (28 Dec 2026)

One-off review of all 236 published posts, asked for by Amol. The weekly run writes its own `2026-53.md`.

## What the data said

- **Search Console now syncs into PostHog** (from 22 Dec 2025). Total so far: 1,112 clicks from 94,602 impressions. 213 of 236 posts had impressions in the last 90 days.
- **Readers rarely click through to an assessment.** Last 60 days: about 14 assessment clicks from the blog, 11 of them on calls to action written for that post. Only about 30 posts had one; the rest showed the same generic line.
- **Sitemap was healthy:** 330 URLs, 0 errors, 0 warnings, last read by Google on 25 Dec.

## Baselines to compare against

Search Console, last 30 days to 25 Dec. The first five have new search copy or links; leave rules and external member are unchanged and act as a control.

| Post | Impressions | Clicks | CTR |
|---|---|---|---|
| csr-applicability | 645 | 1 | 0.16% |
| safety-officers | 377 | 1 | 0.27% |
| gratuity-vs-superannuation-vs-nps | 303 | 1 | 0.33% |
| overtime-pay-rules | 261 | 1 | 0.38% |
| do-you-need-an-internal-committee | 393 | 4 | 1.02% |
| leave-rules (control) | 6,954 | 54 | 0.78% |
| external-member (control) | 1,901 | 42 | 2.21% |

## What shipped

1. **Every post has its own call to action** (209 added). About 40 posts now point to the assessment that asks about their topic: overtime and final settlement to Labour Code, pollution consent and MSME payments to State-wise, turnover limits to GST.
2. **Every post links to an assessment in its text.** 20 did not; 17 of those named one without linking it.
3. **54 closing lines rewritten.** Many said the assessment covered something it does not ask about (CSR, ESOP, FEMA, TDS, fire NOC, RERA) or linked to the wrong one.
4. **Search titles and descriptions:** all titles are now 60 characters or fewer (66 were longer), all descriptions 155 or fewer (105 were longer). Headings and page text are unchanged.
5. **Sitemap dates:** a new `updated` frontmatter date tells Google a post changed without claiming a legal review. No `lastReviewed` date was moved.
6. **Featured posts on /blog** refreshed from 60 days of visitors.
7. Tests now fail if a new post lacks a call to action, an assessment link, or a title and description that fit.

No legal facts were re-checked in this review.

## How to measure (around 25 Jan 2027)

- `blog_cta_clicked` with `copy = post_specific`, per 100 blog pageviews. Baseline: about 14 clicks in 60 days.
- CTR for the table above.

```sql
select replaceRegexpOne(page, '^https?://[^/]+', '') p, sum(clicks) c, sum(impressions) i, round(100*c/i, 2) ctr
from googlesearchconsole_search_analytics_by_page
where date >= today() - 30 and page like '%/blog/%'
group by p order by i desc limit 50
```
