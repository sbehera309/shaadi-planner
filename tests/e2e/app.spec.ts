import { test, expect } from '@playwright/test';

test.describe('Vivaah Wedding Planner — End-to-End UI Flows', () => {
  test.beforeEach(async ({ page }) => {
    // Ensure every test starts as a clean brand-new user with empty localStorage
    await page.addInitScript(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
  });

  test('brand-new user starts on a clean blank slate with zero other-user data', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByText(/Plan Your Dream Wedding/i)).toBeVisible({ timeout: 15000 });

    const bodyText = await page.locator('body').innerText();
    expect(bodyText.toLowerCase()).not.toContain('shtlpatel');
    expect(bodyText.toLowerCase()).not.toContain('sandeep');
  });

  test('navigates all Vendor tabs including Hair & Makeup (Cinderella Bridez) and Day Coordinator (Detailed Affairs)', async ({
    page,
  }) => {
    await page.goto('/dashboard/vendors?section=makeup');
    await expect(page.getByRole('heading', { name: /Bridal Hair & Makeup/i })).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText('Cinderella Bridez').first()).toBeVisible();

    await page.goto('/dashboard/vendors?section=coordinator');
    await expect(
      page.getByRole('heading', { name: /Day Coordinators & Wedding Planners/i })
    ).toBeVisible();
    await expect(page.getByText('Detailed Affairs Team').first()).toBeVisible();

    await page.goto('/dashboard/vendors?section=photo');
    await expect(
      page.getByRole('heading', { name: /Photography & Videography/i })
    ).toBeVisible();
    await expect(page.getByText('Urban Phulkari Films').first()).toBeVisible();
  });

  test('adding a confirmed vendor with deposit automatically syncs to Budget & Payments', async ({
    page,
  }) => {
    await page.goto('/dashboard/vendors?section=photo');
    await expect(
      page.getByRole('heading', { name: /Photography & Videography/i })
    ).toBeVisible({ timeout: 15000 });

    await page.getByRole('button', { name: /Add Photo \/ Video Vendor/i }).click();
    await page.getByPlaceholder(/Urban Phulkari Films/i).fill('Test Cinema House');

    // Set status to Confirmed / Booked
    const selects = page.locator('form select');
    await selects.nth(1).selectOption('confirmed');

    // Fill Agreed Amount and Deposit Paid
    const numberInputs = page.locator('form input[type="number"]');
    await numberInputs.nth(0).fill('9000');
    await numberInputs.nth(1).fill('2000');

    await page.getByRole('button', { name: /Save to My Vendors/i }).click();
    await expect(page.getByText('Test Cinema House').first()).toBeVisible();

    // Navigate to Budget & Payments and verify automatic sync
    await page.goto('/dashboard/budget');
    await expect(page.getByText('Test Cinema House').first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('$9,000').first()).toBeVisible();
    await expect(page.getByText('$2,000').first()).toBeVisible();
  });

  test('Contracts Vault, Guests & RSVPs, Event Timelines, and Rooms & Logistics load cleanly', async ({
    page,
  }) => {
    const routes: Array<{ path: string; heading: RegExp }> = [
      { path: '/dashboard/contracts', heading: /Contracts Vault/i },
      { path: '/dashboard/guests', heading: /Guests/i },
      { path: '/dashboard/timelines', heading: /Event Timelines|Run-of-Show/i },
      { path: '/dashboard/logistics', heading: /Rooms & Logistics/i },
    ];

    for (const route of routes) {
      await page.goto(route.path);
      await expect(page.locator('h1').first()).toContainText(route.heading, { timeout: 15000 });
    }
  });
});
