import { test, expect, Page } from '@playwright/test';
import { selectFromDropdown } from './utils/form-helpers';

/**
 * Cross-Assessment Consistency Tests
 *
 * Verifies UI/UX consistency across three assessment types:
 * - Statutory Health Check
 * - Labour Code Readiness
 * - DPDP Gap Assessment
 *
 * NOTE on scope: Step 0 asks only business details; contact details
 * (name, email, WhatsApp, company) and consent are asked on the shared
 * "Your results are ready" step (<ContactDetailsStep>) after the last
 * question (2026-12). The "Contact Step Consistency" block below checks that
 * all three land on that same step with the same fields. Submitting it
 * saves the row and needs a real Supabase project, so these tests stop there.
 */

/**
 * Question/option buttons only — excludes nav controls (Back/Previous/More
 * details) by text and the icon-only theme toggle by aria-label (it has no
 * visible text, so a text-only filter doesn't catch it and it ends up
 * "first" since it's in the header, before any real question).
 */
function answerOptionButtons(page: Page) {
  return page
    .locator('button:not([aria-label*="mode" i]):not([aria-label*="theme" i])')
    .filter({ hasNotText: /^(Back|Previous|More details|Hide details)$/ });
}

const ASSESSMENTS = [
  { path: '/assessment/statutory-health', name: 'Statutory Health Check' },
  { path: '/assessment/labour-code', name: 'Labour Code Readiness' },
  { path: '/assessment/dpdp', name: 'DPDP Gap Assessment' }
];

test.describe('Cross-Assessment - Navigation Consistency', () => {

  for (const assessment of ASSESSMENTS) {
    test(`${assessment.name} should be accessible from homepage`, async ({ page }) => {
      await page.goto('/');

      // Homepage assessment cards are a single link combining badge + title +
      // description + CTA into one accessible name — match by the first word
      // of the assessment name rather than an exact link name.
      const assessmentLink = page.getByRole('link', { name: new RegExp(assessment.name.split(' ')[0], 'i') });
      await expect(assessmentLink.first()).toBeVisible();
    });

    test(`${assessment.name} should have back navigation`, async ({ page }) => {
      await page.goto(assessment.path);

      const homeLink = page.locator('a[href="/"]').first();
      await expect(homeLink).toBeVisible();
    });
  }
});

test.describe('Cross-Assessment - Form Consistency', () => {

  test('no assessment asks for contact details on Step 0', async ({ page }) => {
    for (const assessment of ASSESSMENTS) {
      await page.goto(assessment.path);

      await expect(page.locator('#contact-email')).toHaveCount(0);
      await expect(page.locator('#contact-companyName')).toHaveCount(0);
    }
  });

  test('all assessments should have industry selector', async ({ page }) => {
    for (const assessment of ASSESSMENTS) {
      await page.goto(assessment.path);

      // All three use the shared BusinessDetailsFields ("Select industry").
      const industryButton = page.getByRole('combobox').filter({ hasText: /select.*industry/i });
      await expect(industryButton.first()).toBeVisible();
    }
  });

  test('all assessments should have state selector', async ({ page }) => {
    for (const assessment of ASSESSMENTS) {
      await page.goto(assessment.path);

      const stateButton = page.getByRole('combobox').filter({ hasText: /select.*state/i });
      await expect(stateButton.first()).toBeVisible();
    }
  });

  test('all assessments should have continue/start button', async ({ page }) => {
    for (const assessment of ASSESSMENTS) {
      await page.goto(assessment.path);

      const startButton = page.getByRole('button', { name: /continue|start/i });
      await expect(startButton).toBeVisible();
    }
  });
});

/**
 * Fill the Step 0 business details for a given assessment and submit it.
 * DPDP has two extra fields (Annual Revenue dropdown, 4 Yes/No radio
 * questions about data processing) the other two don't — filled here so its
 * form reaches the same "ready to submit" state as the others.
 */
async function fillBasicDetails(page: Page, assessmentType: string) {
  await selectFromDropdown(page, /select.*state/i, 'Maharashtra');
  await selectFromDropdown(page, /select.*employee|select range/i, '10-19');
  await selectFromDropdown(page, /select.*industry/i, 'Information Technology');

  if (assessmentType === 'dpdp') {
    await selectFromDropdown(page, /select.*revenue/i, 'Below');
    // 4 required Yes/No radios (data-processing profile) — answer No to
    // each; unanswered ones block submission ("Invalid option: expected
    // one of \"yes\"|\"no\"").
    const noRadios = page.getByRole('radio', { name: /^no$/i });
    const count = await noRadios.count();
    for (let i = 0; i < count; i++) {
      await noRadios.nth(i).click();
    }
  }

  // Short timeout + swallow failure so a blocked Step 0 fails on the
  // caller's assertion rather than hanging for the default timeout.
  await page.getByRole('button', { name: /continue to assessment|start assessment/i })
    .click({ timeout: 5000 })
    .catch(() => {});
  await page.waitForTimeout(1000);
}

test.describe('Cross-Assessment - Question UI Consistency', () => {

  test('all assessments should render an answerable first question', async ({ page }) => {
    // Not literally "has a Yes button": DPDP's compliance questions mix
    // Yes/No with multi-choice buttons (verified live — its Question 1 of
    // 33 is multi-choice), so asserting Yes/No specifically isn't true
    // across all three. What IS consistent: after details are submitted,
    // some set of clickable answer buttons renders.
    for (const assessment of ASSESSMENTS) {
      await page.goto(assessment.path);
      await fillBasicDetails(page, assessment.path.split('/').pop()!);

      expect(await answerOptionButtons(page).count(), `${assessment.name} should show answer option buttons`).toBeGreaterThan(0);
    }
  });

  test('all assessments should have progress indicator', async ({ page }) => {
    for (const assessment of ASSESSMENTS) {
      await page.goto(assessment.path);
      await fillBasicDetails(page, assessment.path.split('/').pop()!);

      const progressIndicator = page.getByText(/%|step|progress|complete/i);
      await expect(progressIndicator.first()).toBeVisible({ timeout: 10000 });
    }
  });
});

test.describe('Cross-Assessment - Contact Step Consistency', () => {

  // Answer whatever question is on screen until the shared contact step
  // ("Your results are ready") appears after the last question.
  async function answerUntilContactStep(page: Page): Promise<boolean> {
    const maxTime = Date.now() + 90000;
    while (Date.now() < maxTime) {
      if (await page.getByRole('heading', { name: /your results are ready/i }).isVisible({ timeout: 300 }).catch(() => false)) {
        return true;
      }
      // Checked before Yes/No, but only when enabled: the submit button is
      // visible-but-disabled as a preview even before the last question is
      // answered (Labour Code, verified live), and stays visible-and-enabled
      // once it is — re-clicking an already-selected Yes/No there is a
      // no-op that never advances, so an *enabled* submit button must win
      // over Yes/No; a disabled one must fall through to answering below.
      const advanceButton = page.getByRole('button', { name: /view my results|get.*report|see results|^complete$/i }).first();
      if (await advanceButton.isVisible({ timeout: 300 }).catch(() => false) && await advanceButton.isEnabled().catch(() => false)) {
        await advanceButton.click();
        await page.waitForTimeout(500);
        continue;
      }
      const yesButton = page.getByRole('button', { name: /^yes$/i }).first();
      if (await yesButton.isVisible({ timeout: 500 }).catch(() => false)) {
        await yesButton.click();
        await page.waitForTimeout(900);
        continue;
      }
      // Multi-choice questions rendered as radio inputs.
      const radioOption = page.getByRole('radio').first();
      if (await radioOption.isVisible({ timeout: 300 }).catch(() => false)) {
        await radioOption.click();
        await page.waitForTimeout(300);
        continue;
      }
      // Multi-choice questions rendered as plain option buttons (DPDP's
      // compliance questions, e.g. "Explicit consent with granular
      // purpose-specific options" — verified live).
      const optionButton = answerOptionButtons(page).first();
      if (await optionButton.isVisible({ timeout: 300 }).catch(() => false)) {
        await optionButton.click();
        await page.waitForTimeout(900);
        continue;
      }
      await page.waitForTimeout(500);
    }
    return false;
  }

  test('all assessments should reach the same contact step on completion', async ({ page }) => {
    // Completing all three in one test (12 + ~30 + 33 questions) legitimately
    // exceeds the default 60s timeout — verified live it was still making
    // real progress (through Statutory Health, well into Labour Code), not
    // stuck.
    test.setTimeout(240000);
    for (const assessment of ASSESSMENTS) {
      await page.goto(assessment.path);
      await fillBasicDetails(page, assessment.path.split('/').pop()!);

      const reached = await answerUntilContactStep(page);
      expect(reached, `${assessment.name} should reach the contact step after the last question`).toBe(true);

      // Same four fields, in the same order, plus the required consent box
      await expect(page.locator('#contact-fullName')).toBeVisible();
      await expect(page.locator('#contact-email')).toBeVisible();
      await expect(page.locator('#contact-phone')).toBeVisible();
      await expect(page.locator('#contact-companyName')).toBeVisible();
      await expect(page.locator('#consent-required')).toBeVisible();

      // Same validation everywhere: an invalid email never submits
      await page.locator('#contact-fullName').fill('Test User');
      await page.locator('#contact-email').fill('invalid-email');
      await page.locator('#contact-phone').fill('9876543210');
      await page.locator('#contact-companyName').fill('Test Co');
      await page.locator('#consent-required').click();
      await page.getByRole('button', { name: /see my results/i }).click();
      await expect(page.getByText(/invalid email address/i)).toBeVisible();
      await expect(page.getByRole('heading', { name: /your results are ready/i })).toBeVisible();
    }
  });
});

test.describe('Cross-Assessment - Color Scheme Consistency', () => {

  test('all assessments should use consistent status colors', async ({ page }) => {
    for (const assessment of ASSESSMENTS) {
      await page.goto(assessment.path);

      const pageContent = await page.content();

      const hasStandardClasses =
        pageContent.includes('bg-green') ||
        pageContent.includes('bg-amber') ||
        pageContent.includes('bg-red') ||
        pageContent.includes('text-green') ||
        pageContent.includes('text-red');

      expect(hasStandardClasses).toBe(true);
    }
  });
});

test.describe('Cross-Assessment - Mobile Consistency', () => {

  test('all assessments should be usable on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    for (const assessment of ASSESSMENTS) {
      await page.goto(assessment.path);

      // Step 0 shows business fields, state first
      await expect(page.getByLabel(/state/i).first()).toBeVisible();

      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      const viewportWidth = await page.evaluate(() => window.innerWidth);
      expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 10);
    }
  });
});
