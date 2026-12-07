import { test, expect } from '@playwright/test';

/**
 * Labour Code Assessment - Simplified Robust Tests
 *
 * Step order (details-last, 2026-12): Step 0 holds business details only
 * (state, employee count, industry); name / email / phone / company are asked
 * on the "Your results are ready" step after the questions.
 */

test.describe('Labour Code Assessment - Core Flow', () => {

  test('should load Labour Code assessment page', async ({ page }) => {
    await page.goto('/assessment/labour-code');
    await expect(page.getByRole('main').getByText(/labour code/i).first()).toBeVisible();
  });

  test('should have business details form with all required fields', async ({ page }) => {
    await page.goto('/assessment/labour-code');

    // Business fields only — contact details come after the questions
    await expect(page.getByText(/employee count/i).first()).toBeVisible();
    await expect(page.getByText(/industry/i).first()).toBeVisible();
    await expect(page.getByText(/state/i).first()).toBeVisible();
    await expect(page.getByLabel(/company name/i)).toHaveCount(0);
    await expect(page.getByLabel(/email/i)).toHaveCount(0);
  });

  test('should show Start Assessment button on the business details step', async ({ page }) => {
    await page.goto('/assessment/labour-code');

    // Click and select from Employee Count dropdown
    const empCountTrigger = page.locator('button[role="combobox"]').filter({ hasText: /select range/i }).first();
    if (await empCountTrigger.isVisible({ timeout: 2000 }).catch(() => false)) {
      await empCountTrigger.click();
      await page.getByRole('option').first().click();
    }

    // Check if start button exists
    const startButton = page.getByRole('button', { name: /start assessment/i }).first();
    await expect(startButton).toBeVisible();
  });
});
