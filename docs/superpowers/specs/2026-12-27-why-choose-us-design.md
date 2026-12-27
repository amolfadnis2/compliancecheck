# Why Choose ComplianceCheck: Design

Date: 2026-12-27 · Status: awaiting owner approval

## 1. Intent

Visitors compare us with their CA, a consultant and ChatGPT, and the site does not help them do it. No assessment page answers "why this and not my CA or ChatGPT?".

**Value proposition:** find out what your business is missing before you pay someone to fix it. Your gaps, the law behind each one and what to do first. Free summary, full report from Rs 499, ready to hand to your CA.

**Proof we lead with (no qualified reviewer exists yet):** don't take our word for it. The full report names the law behind every gap, so the buyer or their CA can check it.

The assumed goal is more visitors trusting the product enough to start, and then pay. The growth log of 25 Dec 2026 shows no real paid report yet, so this is a hypothesis.

## 2. Goals, non-goals, anti-goals

**Goals**
- The message appears at each step to payment: homepage, 8 assessment pages, blog end card, payment step.
- One source for the copy.
- Every claim is true on the day it ships.

**Non-goals:** a comparison page, a ChatGPT blog post, a reviewer badge, new prices, new assessment questions, A/B testing, changes to `/for-professionals`.

**Anti-goals**
- Claiming or implying that a CA, CS or lawyer has reviewed the content.
- Telling people to drop their CA (CAs are also our partner channel).
- Naming Deloitte, EY or any other firm.
- Quoting competitor prices, AI error rates or compliance statistics.
- Saying the *free summary* shows section-level citations. Only the paid report does.

## 3. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (picked by the owner)** | One shared block along the whole path to payment | Reaches people where they decide; touches many pages |
| B | One comparison page plus a ChatGPT post | Contained, but starts with no traffic |
| C | Rewrite headlines and descriptions only | Smallest, but never answers the question |

A was picked because blog posts bring 549 of 580 Google clicks (28-day export in `docs/growth-log/2026-50.md`), so a separate page would be missed by most visitors.

## 4. Order of work

Three stages, each its own pull request. Stage 2 does not ship before stage 1 is merged.

### Stage 1: make the claim true

Check every law reference in the reports of all 8 assessments against official text (India Code, Gazette, ministry PDFs).

- Known problems: Statutory Health and State-wise each say the Payment of Gratuity Act 1972 was replaced, while another rule still cites its s.4A; Food Business cites the 1972 Act alone. Other references to pre-Code Acts (EPF, ESI, Factories, Bonus, Maternity Benefit) sit in the same files and in the Labour Code rules.
- For each reference: keep it if still valid (including under a savings clause), replace it with the current provision, or remove the part that cannot be confirmed. Never fill a gap from a Bill or a legal blog.
- Keep a list of each changed reference with its official source in the pull request.
- Bump an assessment's review date only when all of its questions and rules have been checked. A references-only pass does not move the date.
- If a wrong reference shows that a question or its scoring is also wrong, stop and bring that to the owner; it is not part of this work.
- Add a test that fails when a rule cites an Act replaced by the Labour Codes with no current reference beside it, with a short list of exceptions and the reason for each.

### Stage 2: say it

**2a. The shared block.** Heading and four short items:

> **Why not just ask my CA or ChatGPT?**
>
> **Your CA.** *(line per assessment, below)*
>
> **ChatGPT.** Good for questions you know to ask. This asks the ones you might miss, using the same checklist every time.
>
> **Check us.** The full report names the law behind every gap, so you or your CA can check it. *See a sample report · Content last reviewed [date] · Who built this*
>
> **What it isn't.** A self-assessment, not legal advice. It doesn't file returns or represent you.

| Assessment | "Your CA" line |
|---|---|
| Statutory Health | Keep them. Many focus on tax and accounts, so use this to see whether PF, ESI, Professional Tax, gratuity and bonus are covered too. |
| Labour Code | Keep them. Many focus on tax and accounts, so use this to see what the four Labour Codes ask of you as an employer. |
| DPDP | Keep them. Data protection usually sits outside tax and accounts work, so use this to see what still needs an owner. |
| State-wise | Keep them. Use this to see which of your state's rules apply, then ask who is handling each one. |
| Food Business | Keep them. Food, fire and liquor licences usually sit outside tax and accounts work, so use this to see what is missing. |
| POSH | Keep them. The Internal Committee, training and annual report usually sit outside tax and accounts work. |
| Auto Dealer | Keep them. Trade certificates, workshop safety and insurance rules usually sit outside tax and accounts work. |
| GST | Keep them. They file your returns; this checks the day-to-day process behind those returns and gives you a fix list to take to them. |
| Homepage | Keep them. Many focus on tax and accounts, so take them your list of labour, POSH and data-protection gaps. |

The sample link is left out where no sample exists (Auto Dealer). The date comes from the existing review-date constant. The homepage version shows neither a sample link nor a date.

**2b. Placement**

| Place | Change |
|---|---|
| 8 assessment pages | Block goes directly above Pricing. The FAQs that today only search engines see become visible below Pricing, from the same source. |
| Homepage | The "How our assessments are built" section is replaced by the block and moves up, directly below the assessment cards. It keeps the "solo founder in Pune" line and the About link. |
| Homepage hero | "No lawyer appointment needed." becomes "Check it yourself, or hand it to your CA." |
| Homepage stat | "15 min / average to complete" becomes the lowest full-report price, taken from the price list ("₹499 / full reports from"). |
| Time claims | Headline says "in about 15 minutes". "How it works" (page and description) says "Most take 5 to 15 minutes". These are estimates and never called an average. |
| "How it works" steps | Reordered to match the product: business details, questions, where to send your report, free summary, payment, PDF. Contact fields move out of step 1. |
| Blog end card | One added line: "The full report names the law behind every gap, so you or your CA can check it." Top and inline cards stay as they are because their wording is already being tested. |
| Comparison blog post | The platform "cost model" row says "Often a subscription; ComplianceCheck is pay per report". Its review date does not change. |
| `llms.txt` | A short "How it compares" section with the homepage wording, so AI tools can quote it. |

**2c. Google descriptions.** Titles stay, because they carry the search terms. Each assessment page's description ends with "Free summary. Full report ₹X names the law behind every gap.", with the price taken from the price list and the total kept to about 155 characters. The start of each description is trimmed to fit.

### Stage 3: payment step

One line under the sample-report link: "Every gap names the law behind it, so your CA can check it." It is hidden when a CA or consultant is filling the assessment in for a client.

This ships only after the contact-step test in the growth log has had its 10 further real views, so the two changes can be told apart.

## 5. Constraints

- Works in light and dark theme on the homepage and blog, and in light on the payment step.
- Prices, dates and names always come from the existing constants.
- Lint, build and unit tests pass for each stage. Pages are checked in a browser at phone and desktop width.
- No new analytics events. No database changes.

## 6. How we will judge it

Real visitors only, four weeks after stage 2 ships, against the 7 days to 25 Dec 2026: 9 blog card clicks, 5 assessment page views, 6 real assessment starts.

- Main measure: assessment starts per assessment page view.
- Also: clicks on the end card specifically, and paid reports.
- Traffic is too low for a statistical result. Read it as a direction, alongside what real visitors say.

If starts rise, consider approach B's ChatGPT post. If they don't, talk to a few real visitors before writing more copy.

## 7. Calls made by the author, open to change

- Three stages, with the reference check first and all 8 assessments included.
- The exact copy in 2a and 2b.
- Replacing the homepage time stat with the starting price.
- Leaving page titles and the top and inline blog cards alone.
- Holding the payment-step line until the current test has data.

## 8. Left to the builder

Component names, file layout, styling within the existing look, and how the descriptions are trimmed.
