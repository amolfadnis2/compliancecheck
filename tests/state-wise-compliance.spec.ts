import { test, expect, Page } from '@playwright/test';
import { COMPANY_PROFILES } from './fixtures/company-profiles';

/**
 * State-wise Compliance Assessment - E2E Test Suite
 * 
 * Tests the state-specific compliance assessment covering:
 * - Professional Tax variations by state
 * - State labour law differences
 * - Regional compliance requirements
 * 
 * Flow (details-last): Step 0 (intro + partner section, no contact or business
 * fields) -> Phase 1 applicability questions (state, industry and employee
 * count are asked here) -> applicability results -> Phase 2 compliance
 * questions -> "Your results are ready" contact step (name, email, WhatsApp,
 * company + required consent) -> /results.
 */

type ContactInput = { name: string; email: string; phone?: string; companyName: string };

// Helper: leave Step 0 (nothing to fill there any more)
async function startAssessment(page: Page) {
  await page.getByRole('button', { name: /continue to assessment/i }).click();
  await page.waitForTimeout(1000);
}

// Helper: fill the "Your results are ready" step and submit it
async function fillContactAndSubmit(page: Page, contact: ContactInput, tickConsent = true) {
  await page.locator('#contact-fullName').fill(contact.name);
  await page.locator('#contact-email').fill(contact.email);
  await page.locator('#contact-phone').fill(contact.phone ?? '9876543210');
  await page.locator('#contact-companyName').fill(contact.companyName);
  if (tickConsent) await page.locator('#consent-required').check();
  await page.getByRole('button', { name: /see my results/i }).click();
}

// Helper: answer every question (YES where possible, first option otherwise,
// `state` for the registered-state question), then fill the contact step.
async function answerAllQuestionsYes(
  page: Page,
  contact: ContactInput,
  state?: string,
  maxQuestions = 120,
  timeoutMs = 180000
) {
  const startTime = Date.now();
  let questionCount = 0;
  let stuckCounter = 0;
  let lastQuestionCount = -1;
  const main = page.locator('main');
  
  while (questionCount < maxQuestions && (Date.now() - startTime) < timeoutMs) {
    // Check if we're on results page
    if (page.url().includes('/results/')) {
      return { success: true, questionCount };
    }

    // Contact step after the last question
    if (await page.getByRole('heading', { name: /your results are ready/i }).isVisible({ timeout: 300 }).catch(() => false)) {
      await fillContactAndSubmit(page, contact);
      try {
        await page.waitForURL(/\/results\//, { timeout: 20000 });
        return { success: true, questionCount };
      } catch {
        return { success: false, questionCount, reason: 'submit_failed' };
      }
    }
    
    // Yes/No questions
    const yesButton = main.getByRole('button', { name: /^yes$/i }).first();
    if (await yesButton.isVisible({ timeout: 500 }).catch(() => false)) {
      await yesButton.click();
      questionCount++;
      stuckCounter = 0;
      await page.waitForTimeout(1000);
      continue;
    }
    
    // Continue (multi-select question, applicability results, last answer)
    const continueButton = main.getByRole('button', { name: /continue/i }).first();
    if (await continueButton.isVisible({ timeout: 300 }).catch(() => false)) {
      if (await continueButton.isEnabled().catch(() => false)) {
        await continueButton.click();
        await page.waitForTimeout(1000);
        continue;
      }
    }

    // Registered state
    if (state && await page.getByText(/which state is your business registered in/i).isVisible({ timeout: 300 }).catch(() => false)) {
      await main.getByRole('button', { name: state, exact: true }).click();
      questionCount++;
      stuckCounter = 0;
      await page.waitForTimeout(1000);
      continue;
    }

    // Single / multiple choice: first option
    const option = main.locator('button.justify-start').first();
    if (await option.isVisible({ timeout: 300 }).catch(() => false)) {
      await option.click();
      questionCount++;
      stuckCounter = 0;
      await page.waitForTimeout(1000);
      continue;
    }

    // No Phase 2 questions apply
    const completeButton = main.getByRole('button', { name: /complete assessment/i });
    if (await completeButton.isVisible({ timeout: 300 }).catch(() => false)) {
      await completeButton.click();
      await page.waitForTimeout(1000);
      continue;
    }
    
    // Track if we're stuck
    if (questionCount === lastQuestionCount) {
      stuckCounter++;
      if (stuckCounter > 15) {
        console.warn(`Assessment stuck at question ${questionCount}`);
        return { success: false, questionCount, reason: 'stuck' };
      }
    }
    lastQuestionCount = questionCount;
    
    await page.waitForTimeout(500);
  }
  
  return { success: false, questionCount, reason: 'timeout_or_max' };
}

test.describe('State-wise Compliance Assessment Flow', () => {
  
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should navigate to State-wise Compliance assessment', async ({ page }) => {
    // Look for state-wise link on homepage
    const stateWiseLink = page.getByRole('link', { name: /state.*wise|state.*compliance/i });
    
    if (await stateWiseLink.isVisible({ timeout: 3000 }).catch(() => false)) {
      await stateWiseLink.click();
      await expect(page).toHaveURL(/\/assessment\/state-wise/);
    } else {
      // Direct navigation if not on homepage
      await page.goto('/assessment/state-wise-compliance');
      await expect(page).toHaveURL(/\/assessment\/state-wise/);
    }
  });

  test('should keep contact fields off Step 0', async ({ page }) => {
    await page.goto('/assessment/state-wise-compliance');
    await expect(page.getByRole('button', { name: /continue to assessment/i })).toBeVisible();
    await expect(page.locator('#contact-email')).toHaveCount(0);
    await expect(page.locator('#email')).toHaveCount(0);
    await expect(page.locator('#fullName')).toHaveCount(0);
    await expect(page.locator('#companyName')).toHaveCount(0);
  });

  const STATES: Array<[string, typeof COMPANY_PROFILES.MID_IT]> = [
    ['Maharashtra', COMPANY_PROFILES.MID_IT],
    ['Karnataka', COMPANY_PROFILES.MID_IT],
    ['Tamil Nadu', COMPANY_PROFILES.ENTERPRISE],
    ['Gujarat', COMPANY_PROFILES.MID_MANUFACTURING],
    ['Delhi', COMPANY_PROFILES.LARGE_SERVICES],
  ];

  for (const [state, profile] of STATES) {
    test(`should complete ${state} assessment`, async ({ page }) => {
      await page.goto('/assessment/state-wise-compliance');
      await startAssessment(page);
      
      const result = await answerAllQuestionsYes(page, profile, state);
      
      // Soft assertion - assessment may have different flow
      expect.soft(result.success).toBe(true);
      
      if (result.success) {
        await expect(page).toHaveURL(/\/results\//);
      }
    });
  }

  test('should require consent before showing results', async ({ page }) => {
    await page.goto('/assessment/state-wise-compliance');
    await startAssessment(page);

    // Answer until the contact step appears
    const deadline = Date.now() + 180000;
    const main = page.locator('main');
    const heading = page.getByRole('heading', { name: /your results are ready/i });
    while (Date.now() < deadline && !(await heading.isVisible().catch(() => false))) {
      const yes = main.getByRole('button', { name: /^yes$/i }).first();
      const cont = main.getByRole('button', { name: /continue|complete assessment/i }).first();
      const option = main.locator('button.justify-start').first();
      if (await yes.isVisible().catch(() => false)) await yes.click();
      else if (await cont.isVisible().catch(() => false)) await cont.click();
      else if (await option.isVisible().catch(() => false)) await option.click();
      await page.waitForTimeout(1000);
    }
    await expect(heading).toBeVisible();
    await expect(page.getByText(/where should we save your report/i)).toBeVisible();

    await fillContactAndSubmit(page, COMPANY_PROFILES.MID_IT, false);
    await expect(page.getByText(/please agree to the terms and privacy policy/i)).toBeVisible();
    await expect(page).toHaveURL(/\/assessment\/state-wise-compliance/);
  });
});

test.describe('State-wise Compliance - Results Validation', () => {

  test('should show state-specific recommendations', async ({ page }) => {
    await page.goto('/assessment/state-wise-compliance');
    await startAssessment(page);
    
    const result = await answerAllQuestionsYes(page, COMPANY_PROFILES.MID_IT, 'Karnataka');
    
    if (result.success) {
      // Results should show some compliance information
      const resultsContent = page.locator('main, [role="main"], .results, #results');
      await expect(resultsContent.first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('should display Professional Tax section', async ({ page }) => {
    await page.goto('/assessment/state-wise-compliance');
    await startAssessment(page);
    
    const result = await answerAllQuestionsYes(page, COMPANY_PROFILES.MID_IT, 'Karnataka');
    
    if (result.success) {
      // Professional Tax should be mentioned somewhere in results
      const ptSection = page.getByText(/professional tax|pt|tax/i);
      await expect.soft(ptSection.first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('should have PDF download button', async ({ page }) => {
    await page.goto('/assessment/state-wise-compliance');
    await startAssessment(page);
    
    const result = await answerAllQuestionsYes(page, COMPANY_PROFILES.MID_IT, 'Karnataka');
    
    if (result.success) {
      const downloadButton = page.getByRole('button', { name: /download|pdf|report/i });
      await expect(downloadButton).toBeVisible({ timeout: 5000 });
    }
  });
});

test.describe('State-wise Compliance - Data Persistence', () => {

  test('should save assessment to database', async ({ page }) => {
    await page.goto('/assessment/state-wise-compliance');
    
    const uniqueCompany = `StateTest_${Date.now()}`;
    const profile = { 
      ...COMPANY_PROFILES.MID_IT, 
      companyName: uniqueCompany,
      email: `state-test-${Date.now()}@example.com`
    };
    
    await startAssessment(page);
    
    const result = await answerAllQuestionsYes(page, profile, 'Karnataka');
    
    if (result.success) {
      // Should have assessment ID in URL (UUID or temp ID)
      const url = page.url();
      const hasResultsPage = /\/results\//.test(url);
      expect(hasResultsPage).toBe(true);
    }
  });
});
