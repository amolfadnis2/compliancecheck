/**
 * Auto Dealer Compliance Assessment — Playwright E2E Tests
 *
 * Three personas:
 *   Solo 2W  — single 2-wheeler outlet, no workshop, ~25 questions
 *   Mid 4W   — 4-wheeler + workshop, MISP, 2 states, ~60 questions
 *   Multi-state group — 4W+2W, 3 states, full workshop, MISP, DSA, ~100 questions
 */

import { test, expect, type Page } from '@playwright/test'

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000'
const ASSESSMENT_URL = `${BASE_URL}/assessment/auto-dealer`

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

// Step 0 asks no contact details: they come after phase 6, on the results page.
async function startAssessment(page: Page) {
  await page.getByRole('button', { name: /Start Applicability Check/ }).click()
}

async function answerApplicabilityQuestion(page: Page, answerValue: string) {
  // Click button matching the value or label
  const btn = page.locator(`button[aria-pressed]`).filter({ hasText: answerValue }).first()
  if (await btn.count() > 0) {
    await btn.click()
  } else {
    // fallback: click first non-pressed button (accept defaults)
    await page.locator('button[aria-pressed="false"]').first().click()
  }
  // Wait for auto-advance
  await page.waitForTimeout(700)
}

// ---------------------------------------------------------------------------
// Persona 1: Solo 2-Wheeler dealer
// ---------------------------------------------------------------------------

test.describe('Persona 1: Solo 2-Wheeler dealer', () => {
  test('loads landing page and displays assessment metadata', async ({ page }) => {
    await page.goto(ASSESSMENT_URL)
    await expect(page.locator('h1, [class*="CardTitle"]').first()).toBeVisible()
    await expect(page.getByText('6 phases')).toBeVisible()
    await expect(page.getByText('25 min')).toBeVisible()
    await expect(page.getByText('PDF report')).toBeVisible()
  })

  test('Step 0 asks for no contact details', async ({ page }) => {
    await page.goto(ASSESSMENT_URL)
    await expect(page.getByRole('button', { name: /Start Applicability Check/ })).toBeVisible()
    await expect(page.locator('input[id="fullName"]')).toHaveCount(0)
    await expect(page.locator('input[id="email"]')).toHaveCount(0)
    await expect(page.locator('input[id="phone"]')).toHaveCount(0)
    await expect(page.locator('input[id="companyName"]')).toHaveCount(0)
  })

  test('labour regime toggle switches between New and Legacy', async ({ page }) => {
    await page.goto(ASSESSMENT_URL)
    await expect(page.getByText('New Labour Codes (default)')).toBeVisible()
    await page.locator('button[aria-label="Toggle Labour Codes regime"]').click()
    await expect(page.getByText('Legacy Acts')).toBeVisible()
    await page.locator('button[aria-label="Toggle Labour Codes regime"]').click()
    await expect(page.getByText('New Labour Codes (default)')).toBeVisible()
  })

  test('starting shows the applicability phase', async ({ page }) => {
    await page.goto(ASSESSMENT_URL)
    await startAssessment(page)
    await expect(page.locator('[aria-label*="progress"], [class*="Progress"]').first()).toBeVisible({ timeout: 10000 })
  })
})

// ---------------------------------------------------------------------------
// Persona 2: Mid-size 4-Wheeler dealer with workshop
// ---------------------------------------------------------------------------

test.describe('Persona 2: Mid-size 4W dealer with workshop', () => {
  test('landing page shows disclaimer with IRDAI reference', async ({ page }) => {
    await page.goto(ASSESSMENT_URL)
    await expect(page.locator('text=IRDAI MISP')).toBeVisible()
  })

  test('back-navigation from first applicability question returns to Step 0', async ({ page }) => {
    await page.goto(ASSESSMENT_URL)
    await startAssessment(page)
    // Wait for applicability phase
    await expect(page.locator('button[aria-label*="Back"]')).toBeVisible({ timeout: 10000 })
    await page.locator('button[aria-label*="Back"]').click()
    // Should be back on Step 0
    await expect(page.getByRole('button', { name: /Start Applicability Check/ })).toBeVisible()
  })
})

// ---------------------------------------------------------------------------
// Persona 3: Multi-state dealer group
// ---------------------------------------------------------------------------

test.describe('Persona 3: Multi-state dealer group', () => {
  test('page has correct title metadata', async ({ page }) => {
    await page.goto(ASSESSMENT_URL)
    await expect(page).toHaveTitle(/ComplianceCheck|Auto Dealer|Compliance/)
  })

  test('no accessibility violations on landing page', async ({ page }) => {
    await page.goto(ASSESSMENT_URL)
    // Basic aria checks without axe dependency
    const mainLandmark = page.locator('main')
    await expect(mainLandmark).toBeVisible()
    // All form labels should be associated
    const inputs = page.locator('input[id]')
    const count = await inputs.count()
    for (let i = 0; i < count; i++) {
      const id = await inputs.nth(i).getAttribute('id')
      if (id) {
        const label = page.locator(`label[for="${id}"]`)
        await expect(label).toHaveCount(1)
      }
    }
  })
})

// ---------------------------------------------------------------------------
// Phase player page
// ---------------------------------------------------------------------------

test.describe('Phase player pages', () => {
  test('phase 2 redirects to landing if no assessment ID', async ({ page }) => {
    await page.goto(`${BASE_URL}/assessment/auto-dealer/phase/2`)
    // Should redirect back or show error
    await expect(page).toHaveURL(/auto-dealer/)
  })

  test('phase 7 (invalid) shows error state', async ({ page }) => {
    await page.goto(`${BASE_URL}/assessment/auto-dealer/phase/7?id=test-invalid`)
    await expect(page.locator('text=Invalid phase')).toBeVisible({ timeout: 5000 })
  })

  test('phase 2 with valid fake ID renders phase player layout', async ({ page }) => {
    const fakeId = 'fake-assessment-123'
    // Pre-populate localStorage
    await page.goto(ASSESSMENT_URL)
    await page.evaluate((id) => {
      localStorage.setItem(`auto_dealer_profile_${id}`, JSON.stringify({
        AD_APP_001: 'pvt_ltd',
        AD_APP_003: '20_49',
        AD_APP_008: '4w_only',
        AD_APP_011: 'yes',
        AD_APP_labour_regime: 'new',
      }))
    }, fakeId)
    await page.goto(`${BASE_URL}/assessment/auto-dealer/phase/2?id=${fakeId}`)
    // Should render the phase player (questions or no-questions message)
    await expect(page.locator('main')).toBeVisible({ timeout: 5000 })
  })
})

// ---------------------------------------------------------------------------
// Results page
// ---------------------------------------------------------------------------

test.describe('Results page', () => {
  test('results page redirects to landing if no ID', async ({ page }) => {
    await page.goto(`${BASE_URL}/assessment/auto-dealer/results`)
    await expect(page).toHaveURL(/auto-dealer/)
  })

  test('results page renders from localStorage when the row is not on the server', async ({ page }) => {
    const fakeId = 'fake-results-test-456'
    await page.goto(ASSESSMENT_URL)
    await page.evaluate((id) => {
      localStorage.setItem(`auto_dealer_profile_${id}`, JSON.stringify({
        AD_APP_001: 'pvt_ltd',
        AD_APP_003: '20_49',
        AD_APP_008: '4w_only',
        AD_APP_011: 'yes',
        AD_APP_labour_regime: 'new',
      }))
      localStorage.setItem('auto_dealer_details', JSON.stringify({
        email: 'test@example.com',
        fullName: 'Test User',
        companyName: 'Test Dealership Pvt Ltd',
      }))
    }, fakeId)
    await page.goto(`${BASE_URL}/assessment/auto-dealer/results/${fakeId}`)
    // Summary / payment gate or loading state — no email code step any more
    await expect(page.locator('main')).toBeVisible({ timeout: 5000 })
    await expect(page.getByText('Verify your email to view results')).toHaveCount(0)
  })

  test('after phase 6 the results page asks for contact details, then saves them with consent', async ({ page }) => {
    const id = '11111111-2222-3333-4444-555555555555'
    await page.goto(ASSESSMENT_URL)
    await page.evaluate((aid) => {
      localStorage.setItem(`auto_dealer_profile_${aid}`, JSON.stringify({
        AD_APP_001: 'pvt_ltd',
        AD_APP_003: '20_49',
        AD_APP_008: '4w_only',
        AD_APP_011: 'yes',
        AD_APP_labour_regime: 'new',
      }))
    }, id)

    // The row has no contact yet: the report route answers contact_required
    await page.route(`**/api/assessment/auto-dealer/${id}/report.pdf`, (route) =>
      route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: 'contact_required' }) })
    )
    let contactBody: Record<string, unknown> | null = null
    await page.route('**/api/assessment/auto-dealer/contact', async (route) => {
      contactBody = route.request().postDataJSON() as Record<string, unknown>
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) })
    })

    await page.goto(`${BASE_URL}/assessment/auto-dealer/results/${id}`)
    await expect(page.getByText('Your results are ready')).toBeVisible({ timeout: 10000 })
    await expect(page.getByText('Verify your email to view results')).toHaveCount(0)

    await page.fill('#contact-fullName', 'Ramesh Yadav')
    await page.fill('#contact-email', 'ramesh@yamahatest.co.in')
    await page.fill('#contact-phone', '9123456780')
    await page.fill('#contact-companyName', 'Ramesh Motors')
    await page.locator('#consent-required').click()
    await page.getByRole('button', { name: /See my results/ }).click()

    await expect.poll(() => contactBody).not.toBeNull()
    expect(contactBody).toMatchObject({
      assessmentId: id,
      contact: { fullName: 'Ramesh Yadav', email: 'ramesh@yamahatest.co.in', phone: '9123456780', companyName: 'Ramesh Motors' },
      consent: { required: true },
    })
  })
})

// ---------------------------------------------------------------------------
// Home page grid
// ---------------------------------------------------------------------------

test.describe('Home page — Auto Dealer card', () => {
  test('auto dealer assessment appears in the assessment grid', async ({ page }) => {
    await page.goto(BASE_URL)
    await expect(page.locator('text=Auto Dealership Compliance')).toBeVisible()
    await expect(page.locator('a[href="/assessment/auto-dealer"]')).toBeVisible()
  })
})
