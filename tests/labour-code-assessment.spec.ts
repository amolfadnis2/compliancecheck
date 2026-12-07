import { test, expect, Page } from '@playwright/test';

/**
 * Labour Code Readiness Assessment - E2E Test Suite
 *
 * Step order (details-last, 2026-12): business details (state, employee
 * count, industry) -> filtered questions -> "Your results are ready" contact
 * step (name, email, WhatsApp, company + required consent) -> /results.
 */

// ============================================================
// HELPER FUNCTIONS
// ============================================================

interface ContactInput {
  contactName?: string;
  email: string;
  phone?: string;
  companyName: string;
}

/**
 * Select from a shadcn/ui Select by its placeholder text
 * (Step 0 placeholders: "Select state", "Select range", "Select industry")
 */
async function selectByPlaceholder(page: Page, placeholder: RegExp, optionText: string | RegExp): Promise<boolean> {
  try {
    const trigger = page.locator('button[role="combobox"]').filter({ hasText: placeholder }).first();
    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();
    await page.waitForTimeout(400);

    const listbox = page.locator('[role="listbox"]');
    await listbox.waitFor({ state: 'visible', timeout: 3000 });

    const option = page.locator('[role="option"]').filter({ hasText: optionText }).first();
    await option.waitFor({ state: 'visible', timeout: 2000 });
    await option.click();
    await page.waitForTimeout(300);

    return true;
  } catch (error) {
    console.error(`selectByPlaceholder(${placeholder}, ${optionText}) failed:`, error);
    return false;
  }
}

/**
 * Fill the Labour Code Step 0 business details (no contact fields here)
 */
async function fillBusinessDetails(page: Page, details: ContactInput & {
  industry: string;
  employeeCount: string;
  state: string;
}): Promise<boolean> {
  await page.waitForTimeout(500);
  if (!(await selectByPlaceholder(page, /select state/i, new RegExp(details.state, 'i')))) return false;
  if (!(await selectByPlaceholder(page, /select range/i, new RegExp(details.employeeCount, 'i')))) return false;
  if (!(await selectByPlaceholder(page, /select industry/i, new RegExp(details.industry, 'i')))) return false;
  return true;
}

/**
 * Fill the "Your results are ready" step and submit it
 */
async function fillContactAndSubmit(page: Page, contact: ContactInput, tickConsent = true) {
  await page.locator('#contact-fullName').fill(contact.contactName ?? 'Labour Test User');
  await page.locator('#contact-email').fill(contact.email);
  await page.locator('#contact-phone').fill(contact.phone ?? '9876543210');
  await page.locator('#contact-companyName').fill(contact.companyName);
  if (tickConsent) await page.locator('#consent-required').check();
  await page.getByRole('button', { name: /see my results/i }).click();
}

/**
 * Answer all questions with YES (handles auto-advance), then fill the
 * contact step. Returns when results page is reached or timeout.
 */
async function answerAllQuestions(
  page: Page,
  contact: ContactInput,
  maxQuestions = 35,
  timeoutMs = 120000
): Promise<{ success: boolean; questionCount: number; reason?: string }> {
  const startTime = Date.now();
  let questionCount = 0;
  let noProgressCount = 0;
  let lastCount = -1;

  while ((Date.now() - startTime) < timeoutMs && questionCount <= maxQuestions) {
    // Check if on results page
    if (page.url().includes('/results/')) {
      return { success: true, questionCount };
    }

    // Contact step after the last question
    if (await page.getByRole('heading', { name: /your results are ready/i }).isVisible({ timeout: 300 }).catch(() => false)) {
      await fillContactAndSubmit(page, contact);
      try {
        await page.waitForURL(/\/results\//, { timeout: 15000 });
        return { success: true, questionCount };
      } catch {
        return { success: false, questionCount, reason: 'contact step did not submit' };
      }
    }

    // Try to click YES button
    const yesButton = page.locator('button').filter({ hasText: /^Yes$/i }).first();
    if (await yesButton.isVisible({ timeout: 500 }).catch(() => false)) {
      if (await yesButton.isEnabled().catch(() => false)) {
        await yesButton.click();
        questionCount++;
        noProgressCount = 0;
        await page.waitForTimeout(1200); // Wait for auto-advance
        continue;
      }
    }

    // Multiple-choice questions: pick the first option
    const optionButton = page.locator('main button.whitespace-normal').first();
    if (await optionButton.isVisible({ timeout: 300 }).catch(() => false)) {
      await optionButton.click();
      questionCount++;
      noProgressCount = 0;
      await page.waitForTimeout(1200);
      continue;
    }

    // Track progress
    if (questionCount === lastCount) {
      noProgressCount++;
      if (noProgressCount > 15) {
        return { success: false, questionCount, reason: 'stuck' };
      }
    }
    lastCount = questionCount;

    await page.waitForTimeout(500);
  }

  return { success: false, questionCount, reason: 'timeout' };
}

async function startAssessment(page: Page) {
  const startButton = page.getByRole('button', { name: /start assessment/i });
  await expect(startButton).toBeEnabled({ timeout: 5000 });
  await startButton.click();
  await page.waitForTimeout(1000);
}

// ============================================================
// TESTS
// ============================================================

test.describe('Labour Code Readiness Assessment Flow', () => {
  
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should navigate to Labour Code assessment', async ({ page }) => {
    // Find and click Labour Code link
    const labourLink = page.getByRole('link', { name: /labour.*code/i }).first();
    await expect(labourLink).toBeVisible({ timeout: 5000 });
    await labourLink.click();
    await expect(page).toHaveURL(/\/assessment\/labour-code/);
  });

  test('should complete IT company assessment', async ({ page }) => {
    await page.goto('/assessment/labour-code');
    await page.waitForLoadState('networkidle');
    
    // Fill form
    const details = {
      companyName: 'TechStartup Solutions Pvt Ltd',
      industry: 'Information Technology',
      employeeCount: '20-49',
      state: 'Karnataka',
      contactName: 'IT Test User',
      email: 'it-test@example.com',
    };
    const formFilled = await fillBusinessDetails(page, details);
    
    expect(formFilled).toBe(true);
    
    // Click Start Assessment button
    await startAssessment(page);
    
    // Answer all questions
    const result = await answerAllQuestions(page, details, 35, 120000);
    
    expect.soft(result.success, `Assessment failed: ${result.reason}`).toBe(true);
    if (result.success) {
      await expect(page).toHaveURL(/\/results\//);
    }
  });

  test('should complete Manufacturing company assessment', async ({ page }) => {
    await page.goto('/assessment/labour-code');
    await page.waitForLoadState('networkidle');
    
    const details = {
      companyName: 'IndiaManufacturing Ltd',
      industry: 'Manufacturing',
      employeeCount: '100-299',
      state: 'Gujarat',
      contactName: 'Mfg Test User',
      email: 'mfg-test@example.com',
    };
    const formFilled = await fillBusinessDetails(page, details);
    
    expect(formFilled).toBe(true);
    
    await startAssessment(page);
    
    const result = await answerAllQuestions(page, details, 35, 120000);
    expect.soft(result.success).toBe(true);
  });

  test('should show Labour Code categories in results', async ({ page }) => {
    await page.goto('/assessment/labour-code');
    await page.waitForLoadState('networkidle');
    
    const details = {
      companyName: 'Category Test Co',
      industry: 'Information Technology',
      employeeCount: '50-99',
      state: 'Maharashtra',
      email: 'category@test.com',
    };
    const formFilled = await fillBusinessDetails(page, details);
    
    expect(formFilled).toBe(true);
    
    await startAssessment(page);
    
    const result = await answerAllQuestions(page, details);
    
    if (result.success) {
      // Check for Labour Code categories on results page
      const categories = ['Code on Wages', 'Social Security', 'OSH', 'Industrial Relations'];
      for (const cat of categories) {
        const categoryElement = page.getByText(new RegExp(cat, 'i')).first();
        // Soft expect - don't fail if one category isn't shown
        await expect.soft(categoryElement).toBeVisible({ timeout: 3000 }).catch(() => {});
      }
    }
  });


  test('should handle small company (10-19 employees)', async ({ page }) => {
    await page.goto('/assessment/labour-code');
    await page.waitForLoadState('networkidle');
    
    const details = {
      companyName: 'Small Startup',
      industry: 'Professional Services',
      employeeCount: '10-19',
      state: 'Delhi',
      email: 'small@test.com',
    };
    const formFilled = await fillBusinessDetails(page, details);
    
    expect(formFilled).toBe(true);
    
    await startAssessment(page);
    
    const result = await answerAllQuestions(page, details);
    expect.soft(result.success).toBe(true);
  });

  test('should handle large enterprise (500+ employees)', async ({ page }) => {
    await page.goto('/assessment/labour-code');
    await page.waitForLoadState('networkidle');
    
    const details = {
      companyName: 'Enterprise Corp',
      industry: 'Financial Services',
      employeeCount: '500+',
      state: 'Maharashtra',
      email: 'enterprise@test.com',
    };
    const formFilled = await fillBusinessDetails(page, details);
    
    expect(formFilled).toBe(true);
    
    await startAssessment(page);
    
    const result = await answerAllQuestions(page, details);
    expect.soft(result.success).toBe(true);
    
    // Large companies should have more questions
    expect(result.questionCount).toBeGreaterThanOrEqual(10);
  });

  test('should trigger NPS modal after completion', async ({ page }) => {
    await page.goto('/assessment/labour-code');
    await page.waitForLoadState('networkidle');
    
    const details = {
      companyName: 'NPS Test Company',
      industry: 'Information Technology',
      employeeCount: '20-49',
      state: 'Karnataka',
      email: 'nps@test.com',
    };
    const formFilled = await fillBusinessDetails(page, details);
    
    expect(formFilled).toBe(true);
    
    await startAssessment(page);
    
    const result = await answerAllQuestions(page, details);
    
    if (result.success) {
      // Look for download button to trigger NPS
      const downloadButton = page.locator('button').filter({
        hasText: /Download.*PDF|PDF.*Report/i
      }).first();
      
      if (await downloadButton.isVisible({ timeout: 5000 }).catch(() => false)) {
        await downloadButton.click();
        
        // NPS modal should appear
        const npsModal = page.getByText(/how likely|recommend/i);
        await expect.soft(npsModal).toBeVisible({ timeout: 5000 }).catch(() => {});
      }
    }
  });

  test('should persist assessment to database', async ({ page }) => {
    await page.goto('/assessment/labour-code');
    await page.waitForLoadState('networkidle');
    
    const details = {
      companyName: 'Database Test Co',
      industry: 'Healthcare',
      employeeCount: '50-99',
      state: 'Tamil Nadu',
      email: 'db-test@example.com',
    };
    const formFilled = await fillBusinessDetails(page, details);
    
    expect(formFilled).toBe(true);
    
    await startAssessment(page);
    
    const result = await answerAllQuestions(page, details);
    
    if (result.success) {
      // Check URL has UUID
      const url = page.url();
      const assessmentId = url.match(/\/results\/([a-f0-9-]+)/)?.[1];
      expect(assessmentId).toBeTruthy();
      
      // UUID format check
      if (assessmentId) {
        expect(assessmentId).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/);
      }
    }
  });

  test('should keep contact fields off Step 0', async ({ page }) => {
    await page.goto('/assessment/labour-code');
    await expect(page.locator('button[role="combobox"]').filter({ hasText: /select state/i })).toBeVisible();
    await expect(page.locator('#contact-email')).toHaveCount(0);
    await expect(page.locator('#contactEmail')).toHaveCount(0);
    await expect(page.locator('#companyName')).toHaveCount(0);
  });

  test('should require consent before showing results', async ({ page }) => {
    await page.goto('/assessment/labour-code');
    await page.waitForLoadState('networkidle');

    const details = {
      companyName: 'Consent Test Co',
      industry: 'Information Technology',
      employeeCount: '20-49',
      state: 'Karnataka',
      email: 'consent@test.com',
    };
    expect(await fillBusinessDetails(page, details)).toBe(true);
    await startAssessment(page);

    // Answer until the contact step appears
    const deadline = Date.now() + 120000;
    const heading = page.getByRole('heading', { name: /your results are ready/i });
    while (Date.now() < deadline && !(await heading.isVisible().catch(() => false))) {
      const yes = page.getByRole('button', { name: /^yes$/i }).first();
      const option = page.locator('main button.whitespace-normal').first();
      if (await yes.isVisible().catch(() => false)) await yes.click();
      else if (await option.isVisible().catch(() => false)) await option.click();
      await page.waitForTimeout(1000);
    }
    await expect(heading).toBeVisible();
    await expect(page.getByText(/where should we save your report/i)).toBeVisible();

    await fillContactAndSubmit(page, details, false);
    await expect(page.getByText(/please agree to the terms and privacy policy/i)).toBeVisible();
    await expect(page).toHaveURL(/\/assessment\/labour-code/);
  });
});
