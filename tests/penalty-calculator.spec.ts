import { test, expect } from '@playwright/test'

const URL = '/calculators/compliance-penalty-calculator'

test.describe('Compliance Penalty Calculator', () => {

  test('page renders with all 5 input areas visible', async ({ page }) => {
    await page.goto(URL)
    await expect(page.getByRole('heading', { name: /compliance penalty calculator/i })).toBeVisible()

    // State select
    await expect(page.getByRole('combobox').first()).toBeVisible()

    // Employee count group
    await expect(page.getByTestId('employee-count-group')).toBeVisible()

    // Industry select
    await expect(page.getByRole('combobox').nth(1)).toBeVisible()

    // Turnover group
    await expect(page.getByTestId('turnover-band-group')).toBeVisible()

    // Personal data switch
    await expect(page.getByRole('switch').first()).toBeVisible()
  })

  test('Calculate button is disabled until all required fields are filled', async ({ page }) => {
    await page.goto(URL)
    const btn = page.getByRole('button', { name: /show my penalties/i })
    await expect(btn).toBeDisabled()
  })

  test('default state shows empty results placeholder', async ({ page }) => {
    await page.goto(URL)
    await expect(page.getByText(/fill in your business details/i)).toBeVisible()
  })

  test('fills form and shows the penalties that can apply', async ({ page }) => {
    await page.goto(URL)

    // Select state
    await page.getByRole('combobox').first().click()
    await page.getByRole('option', { name: 'Maharashtra' }).click()

    // Select 50 employees
    await page.getByTestId('employee-count-group').getByRole('button', { name: '50', exact: true }).click()

    // Select industry
    await page.getByRole('combobox').nth(1).click()
    await page.getByRole('option', { name: /IT \/ ITeS/i }).click()

    // Select turnover
    await page.getByTestId('turnover-band-group').getByRole('button', { name: /2 – 10 Cr/i }).click()

    // Enable DPDP switch
    await page.getByRole('switch').first().click()

    // Calculate
    await page.getByRole('button', { name: /show my penalties/i }).click()

    // Wait for results
    await expect(page.getByRole('heading', { name: /penalties can apply/i })).toBeVisible({ timeout: 5000 })
    await expect(page.getByText(/typical/i)).toHaveCount(0)
  })

  test('increasing employee count from 5 to 100 lists more penalties', async ({ page }) => {
    await page.goto(URL)

    const selectState = async () => {
      await page.getByRole('combobox').first().click()
      await page.getByRole('option', { name: 'Karnataka' }).click()
    }

    const selectIndustry = async () => {
      await page.getByRole('combobox').nth(1).click()
      await page.getByRole('option', { name: /manufacturing/i }).click()
    }

    const selectTurnover = async () => {
      await page.getByTestId('turnover-band-group').getByRole('button', { name: /2 – 10 Cr/i }).click()
    }

    // First calculation with 5 employees
    await selectState()
    await page.getByTestId('employee-count-group').getByRole('button', { name: '5', exact: true }).click()
    await selectIndustry()
    await selectTurnover()
    await page.getByRole('button', { name: /show my penalties/i }).click()
    await page.waitForTimeout(600)

    const count1 = await page.getByTestId('penalty-row').count()

    // Reset and recalculate with 100 employees
    await page.getByRole('button', { name: /start again/i }).click()
    await selectState()
    await page.getByTestId('employee-count-group').getByRole('button', { name: '100', exact: true }).click()
    await selectIndustry()
    await selectTurnover()
    await page.getByRole('button', { name: /show my penalties/i }).click()
    await page.waitForTimeout(600)

    const count2 = await page.getByTestId('penalty-row').count()

    expect(count1).toBeGreaterThan(0)
    expect(count2).toBeGreaterThan(count1)
  })

  test('toggling personal data switch on lists DPDP as not started yet', async ({ page }) => {
    await page.goto(URL)

    await page.getByRole('combobox').first().click()
    await page.getByRole('option', { name: 'Delhi' }).click()
    await page.getByTestId('employee-count-group').getByRole('button', { name: '20', exact: true }).click()
    await page.getByRole('combobox').nth(1).click()
    await page.getByRole('option', { name: /IT \/ ITeS/i }).click()
    await page.getByTestId('turnover-band-group').getByRole('button', { name: /40L – 2 Cr/i }).click()

    // Personal data OFF — calculate
    await page.getByRole('button', { name: /show my penalties/i }).click()
    await page.waitForTimeout(600)

    const hasDPDPOff = await page.getByTestId('penalty-row').filter({ hasText: 'DPDP Act 2023' }).first().isVisible().catch(() => false)

    // Recalculate with personal data ON
    await page.getByRole('button', { name: /start again/i }).click()
    await page.getByRole('combobox').first().click()
    await page.getByRole('option', { name: 'Delhi' }).click()
    await page.getByTestId('employee-count-group').getByRole('button', { name: '20', exact: true }).click()
    await page.getByRole('combobox').nth(1).click()
    await page.getByRole('option', { name: /IT \/ ITeS/i }).click()
    await page.getByTestId('turnover-band-group').getByRole('button', { name: /40L – 2 Cr/i }).click()
    await page.getByRole('switch').first().click() // enable personal data

    await page.getByRole('button', { name: /show my penalties/i }).click()
    await page.waitForTimeout(600)

    const hasDPDPOn = await page.getByTestId('penalty-row').filter({ hasText: 'DPDP Act 2023' }).first().isVisible().catch(() => false)

    expect(hasDPDPOff).toBe(false)
    expect(hasDPDPOn).toBe(true)
    await expect(page.getByText(/starts 13 may 2027/i)).toBeVisible()
  })

  test('result ends with one main assessment button at its real price', async ({ page }) => {
    await page.goto(URL)

    await page.getByRole('combobox').first().click()
    await page.getByRole('option', { name: 'Maharashtra' }).click()
    await page.getByTestId('employee-count-group').getByRole('button', { name: '100', exact: true }).click()
    await page.getByRole('combobox').nth(1).click()
    await page.getByRole('option', { name: /IT \/ ITeS/i }).click()
    await page.getByTestId('turnover-band-group').getByRole('button', { name: /2 – 10 Cr/i }).click()
    await page.getByRole('switch').first().click()    // personal data on

    await page.getByRole('button', { name: /show my penalties/i }).click()
    await page.waitForTimeout(600)

    const main = page.getByTestId('main-assessment')
    await expect(main).toHaveCount(1)
    await expect(main).toHaveAttribute('href', '/assessment/statutory-health')
    await expect(page.getByText(/full report ₹499, one-time/i).first()).toBeVisible()
  })

  test('email gate form appears after results are shown', async ({ page }) => {
    await page.goto(URL)

    await page.getByRole('combobox').first().click()
    await page.getByRole('option', { name: 'Tamil Nadu' }).click()
    await page.getByTestId('employee-count-group').getByRole('button', { name: '50', exact: true }).click()
    await page.getByRole('combobox').nth(1).click()
    await page.getByRole('option', { name: /healthcare/i }).click()
    await page.getByTestId('turnover-band-group').getByRole('button', { name: /10 – 50 Cr/i }).click()

    await page.getByRole('button', { name: /show my penalties/i }).click()
    await page.waitForTimeout(600)

    await expect(page.getByText(/get this list as a pdf/i)).toBeVisible()
    await expect(page.getByPlaceholder(/you@company\.com/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /email me the report/i })).toBeVisible()

    // Sending is blocked until the required consent box is ticked
    await page.getByPlaceholder(/you@company\.com/i).fill('test@example.com')
    await page.getByRole('button', { name: /email me the report/i }).click()
    await expect(page.getByRole('alert').filter({ hasText: /terms and privacy/i })).toBeVisible()
    await page.locator('#consent-required').click()
    await expect(page.locator('#consent-required')).toBeChecked()
  })

  test('mobile viewport (375px) renders form and results correctly', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto(URL)

    await expect(page.getByRole('heading', { name: /compliance penalty calculator/i })).toBeVisible()
    await expect(page.getByRole('combobox').first()).toBeVisible()
    await expect(page.getByTestId('employee-count-group')).toBeVisible()

    await page.getByRole('combobox').first().click()
    await page.getByRole('option', { name: 'Gujarat' }).click()
    await page.getByTestId('employee-count-group').getByRole('button', { name: '50', exact: true }).click()
    await page.getByRole('combobox').nth(1).click()
    await page.getByRole('option', { name: /retail/i }).click()
    await page.getByTestId('turnover-band-group').getByRole('button', { name: /40L – 2 Cr/i }).click()

    await page.getByRole('button', { name: /show my penalties/i }).click()
    await page.waitForTimeout(700)

    await expect(page.getByRole('heading', { name: /penalties can apply/i })).toBeVisible()
  })

  test('keyboard navigation through form inputs', async ({ page }) => {
    await page.goto(URL)

    // Tab to state select and interact
    await page.getByRole('combobox').first().focus()
    await expect(page.getByRole('combobox').first()).toBeFocused()

    // Tab to next focusable element
    await page.keyboard.press('Tab')

    // Employee count group buttons are focusable
    const firstEmpBtn = page.getByTestId('employee-count-group').getByRole('button').first()
    await firstEmpBtn.focus()
    await expect(firstEmpBtn).toBeFocused()
    await page.keyboard.press('Enter')

    // Button should now be selected (aria-pressed=true)
    await expect(firstEmpBtn).toHaveAttribute('aria-pressed', 'true')
  })

  test('disclaimer box is visible in results', async ({ page }) => {
    await page.goto(URL)

    await page.getByRole('combobox').first().click()
    await page.getByRole('option', { name: 'Rajasthan' }).click()
    await page.getByTestId('employee-count-group').getByRole('button', { name: '20', exact: true }).click()
    await page.getByRole('combobox').nth(1).click()
    await page.getByRole('option', { name: /manufacturing/i }).click()
    await page.getByTestId('turnover-band-group').getByRole('button', { name: /2 – 10 Cr/i }).click()

    await page.getByRole('button', { name: /show my penalties/i }).click()
    await page.waitForTimeout(600)

    await expect(page.getByText(/not a prediction/i)).toBeVisible()
    await expect(page.getByText(/not legal advice/i).first()).toBeVisible()
  })

  test('methodology link is present and navigable', async ({ page }) => {
    await page.goto(URL)

    await page.getByRole('combobox').first().click()
    await page.getByRole('option', { name: 'Karnataka' }).click()
    await page.getByTestId('employee-count-group').getByRole('button', { name: '50', exact: true }).click()
    await page.getByRole('combobox').nth(1).click()
    await page.getByRole('option', { name: /IT \/ ITeS/i }).click()
    await page.getByTestId('turnover-band-group').getByRole('button', { name: /2 – 10 Cr/i }).click()

    await page.getByRole('button', { name: /show my penalties/i }).click()
    await page.waitForTimeout(600)

    const methodLink = page.getByRole('link', { name: /where each figure comes from/i })
    await expect(methodLink).toBeVisible()
    await methodLink.click()
    await expect(page).toHaveURL(/methodology/)
    await expect(page.getByRole('heading', { name: /where each penalty figure comes from/i })).toBeVisible()
  })

  test('PF late payment calculator shows interest and damages', async ({ page }) => {
    await page.goto(URL)
    await page.getByLabel(/amount paid late/i).fill('100000')
    await page.getByLabel(/date paid/i).fill('2026-09-15')
    await page.getByLabel(/month the salary/i).selectOption('08')
    await page.getByLabel('Year').selectOption('2025')
    await page.getByRole('button', { name: /calculate interest and damages/i }).click()
    const result = page.getByTestId('late-payment-result')
    await expect(result).toContainText('365 days late')
    await expect(result).toContainText('₹24,000')
  })
})
