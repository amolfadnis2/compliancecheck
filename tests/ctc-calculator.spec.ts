import { test, expect } from '@playwright/test'

/**
 * Smoke tests for the 2026-27 CTC calculator (/calculator/ctc).
 * The figures are checked by hand in docs/offer-compare and by the unit
 * tests in tests/unit/offer-compare-engine.test.ts.
 */

test.describe('CTC calculator 2026-27', () => {
  test('CTC-only mode: ₹12 lakh in Pune → ₹91,387 a month, new regime wins', async ({ page }) => {
    await page.goto('/calculator/ctc')
    await page.getByLabel('Annual CTC').fill('1200000')
    // Pune, fixed pay 12L: basic 6L, HRA 3L, employer PF 36k, gratuity 28,860,
    // special 2,35,140 → (11,35,140 − PF 36,000 − PT 2,500) / 12, no tax.
    await expect(page.getByTestId('monthly-in-hand')).toHaveText('₹91,387')
    await expect(page.getByTestId('regime-winner')).toContainText('new regime is better')
    await expect(page.getByTestId('break-even')).toContainText('₹5,85,140')
    await expect(page.getByText('ASSUMED').first()).toBeVisible()
  })

  test('breakup mode updates live and shows the old vs new table', async ({ page }) => {
    await page.goto('/calculator/ctc')
    await page.getByRole('radio', { name: 'I have the breakup' }).click()
    await page.getByLabel('Basic', { exact: true }).fill('1000000')
    await page.getByLabel('HRA', { exact: true }).fill('500000')
    await page.getByLabel('Special / flexi allowance').fill('500000')
    await expect(page.getByRole('table', { name: /old and new regimes/ })).toContainText('Taxable income')
    await expect(page.getByTestId('monthly-in-hand')).not.toHaveText('₹91,387')
  })
})
