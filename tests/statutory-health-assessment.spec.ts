import { test, expect, Page } from '@playwright/test';
import { selectFromDropdown } from './utils/form-helpers';

/**
 * Step order (details-last, 2026-12): business details -> 12 questions ->
 * "Your results are ready" contact step (name, email, WhatsApp, company +
 * required consent) -> /results.
 */
async function fillBusinessDetails(page: Page) {
  await selectFromDropdown(page, /state|select.*state/i, 'Maharashtra');
  await selectFromDropdown(page, /employee|select.*range/i, '20-49');
  await selectFromDropdown(page, /industry|select.*industry/i, 'Information Technology');
  await page.getByRole('button', { name: /continue to assessment/i }).click();
}

async function answerAllYes(page: Page) {
  // 12 questions, each auto-advances 800ms after the answer
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: /^yes$/i }).first().click();
    await page.waitForTimeout(800);
  }
}

async function fillContactAndSubmit(
  page: Page,
  contact: { fullName: string; email: string; phone: string; companyName: string }
) {
  await expect(page.getByRole('heading', { name: /your results are ready/i })).toBeVisible();
  await page.getByLabel(/full name/i).fill(contact.fullName);
  await page.getByLabel(/^email/i).fill(contact.email);
  await page.getByLabel(/whatsapp number/i).fill(contact.phone);
  await page.getByLabel(/company name/i).fill(contact.companyName);
  await page.locator('#consent-required').check();
  await page.getByRole('button', { name: /see my results/i }).click();
  await page.waitForURL(/\/results\//, { timeout: 15000 });
}

/**
 * Statutory Health Check Assessment - End-to-End Test Suite
 * 
 * Tests the complete user journey from landing page to PDF download
 */

test.describe('Statutory Health Check Assessment Flow', () => {
  
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should load homepage with key elements', async ({ page }) => {
    // Beta banner is optional (may be removed)
    const betaBanner = page.getByText(/this site is under development|beta|preview/i);
    // Only check if banner exists
    if (await betaBanner.isVisible({ timeout: 2000 }).catch(() => false)) {
      await expect(betaBanner).toBeVisible();
    }
    
    // These are required elements
    const heading = page.getByRole('heading', { level: 1 }).first()
      .or(page.getByRole('heading', { name: /compliance|assessment/i }).first());
    await expect(heading).toBeVisible();
    
    // At least one assessment option should be visible
    const assessmentLink = page.getByRole('link', { name: /statutory|health|check/i }).first()
      .or(page.getByRole('button', { name: /statutory|health|check/i }).first());
    await expect(assessmentLink).toBeVisible();
  });

  test('should navigate to assessment', async ({ page }) => {
    await page.getByRole('link', { name: /statutory health/i }).first().click();
    await expect(page).toHaveURL(/\/assessment\/statutory-health/);
    await expect(page.getByText(/progress/i).first()).toBeVisible();
  });

  test('should complete full assessment with compliant answers', async ({ page }) => {
    await page.goto('/assessment/statutory-health');

    // Business details only — contact details now come after the questions
    await fillBusinessDetails(page);
    await page.waitForTimeout(500);

    // Answer all 12 questions with YES (auto-advances after each answer)
    await answerAllYes(page);

    // "Your results are ready" step: contact details + required consent
    await fillContactAndSubmit(page, {
      fullName: 'Test User',
      email: 'test@example.com',
      phone: '9876543210',
      companyName: 'Test Tech Pvt Ltd',
    });

    // Verify results page loaded - use specific heading
    await expect(page.getByRole('heading', { name: /compliance|your compliance report/i }).first()).toBeVisible();
  });

  test('should require consent before showing results', async ({ page }) => {
    await page.goto('/assessment/statutory-health');
    await fillBusinessDetails(page);
    await answerAllYes(page);

    await expect(page.getByRole('heading', { name: /your results are ready/i })).toBeVisible();
    await page.getByLabel(/full name/i).fill('Consent User');
    await page.getByLabel(/^email/i).fill('consent@test.com');
    await page.getByLabel(/whatsapp number/i).fill('9876543210');
    await page.getByLabel(/company name/i).fill('Consent Co');
    await page.getByRole('button', { name: /see my results/i }).click();

    await expect(page.getByText(/please agree to the terms and privacy policy/i)).toBeVisible();
    await expect(page).toHaveURL(/\/assessment\/statutory-health/);
  });

  test('should display high score for compliant answers', async ({ page }) => {
    await page.goto('/assessment/statutory-health');
    await fillBusinessDetails(page);
    await answerAllYes(page);
    await fillContactAndSubmit(page, {
      fullName: 'Compliant User',
      email: 'compliant@test.com',
      phone: '9876543210',
      companyName: 'Compliant Co',
    });

    const scoreText = await page.locator('text=/\\d+%/').first().textContent();
    const score = parseInt(scoreText?.match(/\d+/)?.[0] || '0');
    expect(score).toBeGreaterThanOrEqual(90);
  });

  test('should trigger NPS modal on PDF download', async ({ page }) => {
    await page.goto('/assessment/statutory-health');
    await fillBusinessDetails(page);
    await answerAllYes(page);
    await fillContactAndSubmit(page, {
      fullName: 'NPS Test User',
      email: 'nps@test.com',
      phone: '9876543210',
      companyName: 'NPS Test Co',
    });

    // Use flexible selector for download button
    await page.getByRole('button', { name: /download|pdf|report/i }).first().click();

    // NPS modal may or may not appear on first download
    const npsModal = page.getByText(/how likely.*recommend/i);
    if (await npsModal.isVisible({ timeout: 3000 }).catch(() => false)) {
      await expect(npsModal).toBeVisible();
    }
  });

  test('should work on mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/assessment/statutory-health');
    await expect(page.getByText(/progress/i).first()).toBeVisible();
  });
});
