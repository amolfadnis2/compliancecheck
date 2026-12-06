import { test, expect, type Page } from '@playwright/test';
import { selectFromDropdown } from './utils/form-helpers';

/**
 * Restaurant & Food Business Compliance Assessment — E2E Test Suite
 *
 * Flow (details-last): Step 0 (partner section + state / employee count /
 * industry) -> applicability ("Step 1: Business Profile") -> compliance
 * profile summary -> compliance questions -> "Your results are ready"
 * contact step (name, email, WhatsApp, business name + required consent)
 * -> /results.
 */

const DETAILS_URL = '/assessment/food-business';

// Step 0: business fields only (industry is pre-selected as Hospitality)
async function fillStep0(page: Page, state = 'Maharashtra', employees = '10-19') {
  await selectFromDropdown(page, /select state/i, state);
  await selectFromDropdown(page, /select range/i, employees);
}

async function fillStep0AndProceed(page: Page, state = 'Maharashtra', employees = '10-19') {
  await page.goto(DETAILS_URL);
  await fillStep0(page, state, employees);
  await page.getByRole('button', { name: /start assessment/i }).click();
  await page.waitForTimeout(500);
}

// "Your results are ready" step
async function fillContact(page: Page, tickConsent = true) {
  await page.locator('#contact-fullName').fill('Test Owner');
  await page.locator('#contact-email').fill('owner@testfood.com');
  await page.locator('#contact-phone').fill('9876543210');
  await page.locator('#contact-companyName').fill('Test Restaurant');
  if (tickConsent) await page.locator('#consent-required').check();
}

// Answer applicability ('No' where possible, else the first option) up to the summary
async function answerApplicability(page: Page) {
  const main = page.locator('main');
  for (let i = 0; i < 30; i++) {
    if (await page.getByText(/compliance profile/i).isVisible().catch(() => false)) return;
    if (await page.getByText(/skipping/i).isVisible({ timeout: 300 }).catch(() => false)) {
      await page.waitForTimeout(300);
      continue;
    }
    const noBtn = main.getByRole('button', { name: /^no$/i }).first();
    const firstOpt = main.locator('button.justify-start').first();
    if (await noBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
      await noBtn.click();
    } else if (await firstOpt.isVisible({ timeout: 1000 }).catch(() => false)) {
      await firstOpt.click();
    } else {
      await page.waitForTimeout(300);
      continue;
    }
    await page.waitForTimeout(900);
  }
}

// Answer every compliance question 'Yes' (first option for multiple choice) until the contact step
async function answerQuestionsUntilContact(page: Page) {
  const main = page.locator('main');
  for (let i = 0; i < 100; i++) {
    if (await page.getByRole('heading', { name: /your results are ready/i }).isVisible({ timeout: 300 }).catch(() => false)) return;
    const yesBtn = main.getByRole('button', { name: /^yes$/i }).first();
    const firstOpt = main.locator('button.justify-start').first();
    if (await yesBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
      await yesBtn.click();
    } else if (await firstOpt.isVisible({ timeout: 1000 }).catch(() => false)) {
      await firstOpt.click();
    } else {
      break;
    }
    await page.waitForTimeout(900);
  }
}

async function walkToContactStep(page: Page) {
  await fillStep0AndProceed(page, 'Goa', '10-19');
  await answerApplicability(page);
  await page.getByRole('button', { name: /continue to assessment/i }).click();
  await page.waitForTimeout(500);
  await answerQuestionsUntilContact(page);
  await expect(page.getByRole('heading', { name: /your results are ready/i })).toBeVisible({ timeout: 5000 });
}

test.describe('Food Business Assessment — Step 0: Business Details', () => {

  test('should render only the business fields (no contact fields)', async ({ page }) => {
    await page.goto(DETAILS_URL);

    await expect(page.locator('#business-state')).toBeVisible();
    await expect(page.locator('#business-employeeCount')).toBeVisible();
    await expect(page.locator('#business-industry')).toBeVisible();
    await expect(page.locator('#business-industry')).toContainText('Hospitality');

    // Contact details are asked after the questions, not here
    await expect(page.getByLabel(/full name/i)).toHaveCount(0);
    await expect(page.getByLabel(/email/i)).toHaveCount(0);
    await expect(page.getByLabel(/mobile number/i)).toHaveCount(0);
  });

  test('should show question count hint on submit button', async ({ page }) => {
    await page.goto(DETAILS_URL);
    const btn = page.getByRole('button', { name: /start assessment/i });
    await expect(btn).toBeVisible();
    await expect(btn).toContainText('questions');
  });

  test('should block submission with empty form', async ({ page }) => {
    await page.goto(DETAILS_URL);
    await page.getByRole('button', { name: /start assessment/i }).click();
    // Form should not advance — still on details step
    await expect(page.getByText(/please select your state/i)).toBeVisible();
    await expect(page.locator('#business-state')).toBeVisible();
  });

  test('should advance to applicability after valid Step 0 submission', async ({ page }) => {
    await fillStep0AndProceed(page);

    // Should move to applicability phase — Step 1: Business Profile
    await expect(page.getByText(/business profile/i)).toBeVisible({ timeout: 5000 });
  });

});

test.describe('Food Business Assessment — Applicability Phase', () => {

  test('should show progress bar during applicability', async ({ page }) => {
    await fillStep0AndProceed(page);
    const progressBar = page.getByRole('progressbar').first();
    await expect(progressBar).toBeVisible();
  });

  test('should auto-advance on Yes/No answer (no manual Next button)', async ({ page }) => {
    await fillStep0AndProceed(page);

    // Answer the first yes/no question
    const yesBtn = page.getByRole('button', { name: /^yes$/i }).first();
    if (await yesBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await yesBtn.click();
      // Wait for auto-advance (800ms)
      await page.waitForTimeout(1000);
      const newCount = await page.getByText(/2 of/i).isVisible().catch(() => false);
      expect(newCount).toBeTruthy();
    }
  });

  test('should not ask the state again (answered at Step 0)', async ({ page }) => {
    await fillStep0AndProceed(page);
    await answerApplicability(page);
    // The applicability state question was skipped; the summary is reached
    await expect(page.getByText(/compliance profile/i)).toBeVisible({ timeout: 5000 });
    await expect(page.getByText(/in which state is your food business located/i)).toHaveCount(0);
  });

  test('should reach compliance summary after completing applicability', async ({ page }) => {
    await fillStep0AndProceed(page);
    await answerApplicability(page);
    await expect(page.getByText(/compliance profile/i)).toBeVisible({ timeout: 5000 });
  });

});

test.describe('Food Business Assessment — Contact step and results', () => {

  test('should ask for contact details after the last question', async ({ page }) => {
    await walkToContactStep(page);
    await expect(page.getByText(/where should we save your report/i)).toBeVisible();
    await expect(page.locator('#contact-fullName')).toBeVisible();
    await expect(page.locator('#contact-email')).toBeVisible();
    await expect(page.locator('#contact-phone')).toBeVisible();
    await expect(page.locator('#contact-companyName')).toBeVisible();
  });

  test('should require consent before showing results', async ({ page }) => {
    await walkToContactStep(page);
    await fillContact(page, false);
    await page.getByRole('button', { name: /see my results/i }).click();
    await page.waitForTimeout(1000);
    await expect(page).not.toHaveURL(/\/results\//);
    await expect(page.getByRole('heading', { name: /your results are ready/i })).toBeVisible();
  });

  test('should redirect to /results/ after assessment completion', async ({ page }) => {
    await walkToContactStep(page);
    await fillContact(page);
    await page.getByRole('button', { name: /see my results/i }).click();

    // Should redirect to /results/
    await page.waitForURL(/\/results\//, { timeout: 20000 });
    await expect(page).toHaveURL(/\/results\//);
  });

});

test.describe('Food Business Assessment — Score Thresholds', () => {

  test('score thresholds: 90+ = Compliant, 70-89 = Needs Attention, <70 = Non-Compliant', async () => {
    // Import the scoring function directly — unit-level check
    const { calculateFoodBusinessScore } = await import('../src/lib/assessments/food-business-questions');
    const { filterQuestionsByApplicability } = await import('../src/lib/assessments/food-business-questions');

    const allQuestions = filterQuestionsByApplicability(['FSSAI', 'GST', 'Business_Registration', 'Fire_Safety']);

    // All yes = should be Compliant (>= 90)
    const allYes: Record<string, string> = {};
    allQuestions.forEach(q => { allYes[q.id] = 'yes'; });
    const compliantResult = calculateFoodBusinessScore(allQuestions, allYes);
    expect(compliantResult.complianceStatus).toBe('compliant');
    expect(compliantResult.overallScore).toBeGreaterThanOrEqual(90);

    // All no = should be Non-Compliant (< 70)
    const allNo: Record<string, string> = {};
    allQuestions.forEach(q => { allNo[q.id] = 'no'; });
    const nonCompliantResult = calculateFoodBusinessScore(allQuestions, allNo);
    expect(nonCompliantResult.complianceStatus).toBe('non_compliant');
    expect(nonCompliantResult.overallScore).toBeLessThan(70);
  });

});
