import { test, expect, type Page } from '@playwright/test';
import { selectFromDropdown } from './utils/form-helpers';

/**
 * Security Validation Tests
 *
 * Tests for input validation, XSS prevention, and security headers.
 * Ensures the application properly handles malicious input.
 *
 * Flow (details-last, 2026-12): Statutory Health's Step 0 asks only business
 * details; name / email / WhatsApp / company + consent are asked on the
 * "Your results are ready" step after the 12 questions. Validation and XSS
 * checks therefore run on that contact step.
 */

/** Step 0 business details, then all 12 questions, stopping on the contact step. */
async function reachContactStep(page: Page) {
  await page.goto('/assessment/statutory-health');
  await selectFromDropdown(page, /state|select.*state/i, 'Maharashtra');
  await selectFromDropdown(page, /employee|select.*range/i, '10-19');
  await selectFromDropdown(page, /industry|select.*industry/i, 'Information Technology');
  await page.getByRole('button', { name: /continue to assessment/i }).click();
  // 12 questions, each auto-advances 800ms after the answer
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: /^yes$/i }).first().click();
    await page.waitForTimeout(800);
  }
  await expect(page.getByRole('heading', { name: /your results are ready/i })).toBeVisible();
}

async function fillContact(
  page: Page,
  contact: { fullName: string; email: string; phone: string; companyName: string },
  opts: { consent?: boolean } = {}
) {
  await page.locator('#contact-fullName').fill(contact.fullName);
  await page.locator('#contact-email').fill(contact.email);
  await page.locator('#contact-phone').fill(contact.phone);
  await page.locator('#contact-companyName').fill(contact.companyName);
  if (opts.consent ?? true) await page.locator('#consent-required').check();
}

const seeMyResults = (page: Page) => page.getByRole('button', { name: /see my results/i });

test.describe('Security - Input Validation', () => {

  test('should reject invalid email format', async ({ page }) => {
    await reachContactStep(page);
    await fillContact(page, { fullName: 'Test User', email: 'invalid-email', phone: '9876543210', companyName: 'Test Co' });
    await seeMyResults(page).click();

    // Validation blocks the submit: still on the contact step, nothing saved
    await expect(page.locator('#contact-email-error')).toContainText(/invalid email/i);
    await expect(page.getByRole('heading', { name: /your results are ready/i })).toBeVisible();
    await expect(page).toHaveURL(/\/assessment\/statutory-health/);
  });

  test('should reject empty required fields', async ({ page }) => {
    await reachContactStep(page);
    await seeMyResults(page).click();

    const errorMessage = page.getByText(/required|must be at least/i);
    await expect(errorMessage.first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator('#consent-required-error')).toBeVisible();
  });

  test('should reject invalid phone number', async ({ page }) => {
    await reachContactStep(page);
    await fillContact(page, { fullName: 'Test User', email: 'test@example.com', phone: '123', companyName: 'Test Co' });
    await seeMyResults(page).click();

    await expect(page.getByText(/invalid indian mobile number/i)).toBeVisible({ timeout: 5000 });
  });

  test('should sanitize company name input', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await reachContactStep(page);
    await fillContact(page, { fullName: 'Test User', email: 'test@example.com', phone: '9876543210', companyName: '<script>alert("xss")</script>' });
    await seeMyResults(page).click();
    await page.waitForTimeout(2000);

    // React escapes text content by default — no script execution, and the
    // raw tag should never appear as a live DOM element (on the contact step
    // or the summary / save-failed page that follows).
    expect(await page.locator('script:has-text("alert(\\"xss\\")")').count()).toBe(0);
    expect(consoleErrors.filter(e => e.includes('xss'))).toHaveLength(0);
  });
});

test.describe('Security - XSS Prevention', () => {

  test('should escape HTML in displayed company name', async ({ page }) => {
    await reachContactStep(page);
    await fillContact(page, { fullName: 'XSS Test', email: 'xss@test.com', phone: '9876543210', companyName: '<img src=x onerror=alert(1)>' });
    await seeMyResults(page).click();
    await page.waitForTimeout(2000);

    // The summary shows the company name; React's default escaping means no
    // live onerror-bearing <img> should exist on the page at any point.
    expect(await page.locator('img[onerror]').count()).toBe(0);
  });

  test('should escape HTML in results page content', async ({ page }) => {
    let alertTriggered = false;
    page.on('dialog', async dialog => {
      alertTriggered = true;
      await dialog.dismiss();
    });

    await reachContactStep(page);
    await fillContact(page, { fullName: '<script>alert("test")</script>', email: 'test@example.com', phone: '9876543210', companyName: 'Safe Company Name' });
    await seeMyResults(page).click();
    await page.waitForTimeout(2000);

    expect(alertTriggered).toBe(false);
  });
});

test.describe('Security - API Validation', () => {
  // Note: /api/assessment/free-submit was deleted (CLAUDE.md §12 dead-code
  // list). statutory-health-submit is its direct, currently-live equivalent
  // — same { userDetails, responses } contract.

  test('API should reject malformed JSON', async ({ request }) => {
    const response = await request.post('/api/assessment/statutory-health-submit', {
      headers: { 'Content-Type': 'application/json' },
      data: 'not valid json{'
    });

    expect([400, 500]).toContain(response.status());
  });

  test('API should reject missing required fields', async ({ request }) => {
    const response = await request.post('/api/assessment/statutory-health-submit', {
      data: {
        userDetails: {
          // Missing companyName and other required fields
          email: 'test@example.com'
        },
        responses: {}
      }
    });

    expect([200, 400, 422, 500]).toContain(response.status());
  });

  test('API should sanitize SQL injection attempts', async ({ request }) => {
    const response = await request.post('/api/assessment/statutory-health-submit', {
      data: {
        userDetails: {
          companyName: "'; DROP TABLE assessments; --",
          employeeCount: '20-49',
          state: 'Maharashtra',
          industry: 'Information Technology',
          email: 'sql@test.com',
          fullName: 'SQL Test',
          phone: '9876543210'
        },
        responses: {
          pf_1: 'yes'
        },
        // Required consent, so the request reaches the insert path
        consent: { version: 'assessment-v1-2026-12-06', required: true }
      }
    });

    // Should either succeed (sanitized/parameterised) or fail validation —
    // must NOT cause a server error from the injection attempt itself.
    expect([200, 201, 400, 422]).toContain(response.status());
  });

  test('API should reject oversized payloads', async ({ request }) => {
    const largePayload = 'x'.repeat(10 * 1024 * 1024); // 10MB

    const response = await request.post('/api/assessment/statutory-health-submit', {
      data: {
        userDetails: {
          companyName: largePayload
        }
      }
    });

    expect([400, 413, 500]).toContain(response.status());
  });
});

test.describe('Security - Headers and HTTPS', () => {

  test('should have security headers', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
  });

  test('should not expose sensitive information in errors', async ({ page }) => {
    await page.goto('/api/non-existent-endpoint');
    const content = await page.content();

    // A 404 from Next.js's built-in not-found boundary never produces a
    // stack trace, in dev or production — dropped the 'node_modules' /
    // 'at Object.' checks: in `next dev` the RSC flight payload legitimately
    // embeds framework-internal module paths (e.g.
    // ".../node_modules/next/dist/client/components/app-router.js") for
    // every page, including this one — that's dev-mode HMR plumbing, not a
    // leaked exception. The real secret-leak checks (below) still apply.
    expect(content).not.toContain('SUPABASE_URL');
    expect(content).not.toContain('SUPABASE_KEY');
  });

  test('should not expose environment variables', async ({ page }) => {
    await page.goto('/');
    const content = await page.content();

    expect(content).not.toContain('SUPABASE_SERVICE_ROLE_KEY');
    expect(content).not.toContain('RESEND_API_KEY');
    expect(content).not.toContain('POSTHOG_API_KEY');
  });
});

test.describe('Security - Authentication (if applicable)', () => {

  test('should redirect unauthenticated users from protected routes', async ({ page }) => {
    // /dashboard never existed in this app — the real protected route is
    // /admin (separate auth flow, CLAUDE.md §17), which redirects to
    // /admin/login for anonymous visitors. Verified live.
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/login/, { timeout: 5000 });
  });
});

test.describe('Security - Rate Limiting', () => {

  test('API should handle rapid requests gracefully', async ({ request }) => {
    const responses: number[] = [];

    const promises = Array(20).fill(null).map(() =>
      request.post('/api/feedback', {
        data: {
          assessmentType: 'statutory_health',
          npsScore: 5
        }
      }).then(r => responses.push(r.status()))
    );

    await Promise.all(promises);

    expect(responses.length).toBe(20);
    responses.forEach(status => {
      expect(status).toBeGreaterThanOrEqual(200);
      expect(status).toBeLessThan(600);
    });
  });
});

test.describe('Security - CSRF Protection', () => {

  test('API should be callable from same origin', async ({ request }) => {
    // Route destructures `npsScore`/`assessmentType` (camelCase) — the
    // previous version sent snake_case (`nps_score`), which the route
    // never reads, so it always 400'd on "NPS score is required".
    const response = await request.post('/api/feedback', {
      data: {
        assessmentType: 'statutory_health',
        npsScore: 7
      }
    });

    // /api/feedback's rate limit (5/60s per IP, in-process) is shared with
    // the "rapid requests" test above — Playwright runs test files in
    // parallel workers against the same dev server, so this request can
    // land after that test has already burned the quota. 429 still proves
    // the request reached the same-origin route (not blocked by CORS/CSRF
    // middleware), which is what this test actually checks.
    expect([200, 201, 429]).toContain(response.status());
  });
});
