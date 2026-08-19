import { test, expect } from '@playwright/test';

test.describe('Transaction Flow', () => {
  // Enable E2E Test Mode environment variable for all tests in this file
  test.use({
    extraHTTPHeaders: {},
  });

  test.beforeEach(async ({ page }) => {
    // Navigate to app with test mode injected
    await page.addInitScript(() => {
      // Mock the Vite env var at runtime since we are hitting a pre-built or dev server
      window.localStorage.setItem('E2E_TEST_MODE', 'true');
      window.localStorage.setItem('finlens_onboarding_completed', 'true');
    });
  });

  test('should complete full Expense CRUD lifecycle and update Net Worth', async ({ page }) => {
    // Intercept API or just use the local Dexie setup
    await page.goto('/');

    await page.waitForTimeout(2000); // Give it a moment to render
    await page.screenshot({ path: 'debug-initial-load.png' });

    // Ensure we are logged in and on the dashboard
    await expect(page.locator('text=Available Balance')).toBeVisible({ timeout: 10000 });
    
    // Initial balance should be ₹0.00 in a fresh IndexedDB
    await expect(page.locator('text=₹0.00').first()).toBeVisible();

    // Navigate to Add Expense
    await page.goto('/add?type=expense');
    
    // Fill Amount
    await page.fill('input[type="number"]', '100');

    // Create a new Category
    await page.selectOption('select', '___NEW___');
    await page.fill('input[placeholder="Category Name"]', 'Groceries');
    await page.click('button:has-text("Create")');

    // Fill Note
    await page.fill('textarea[placeholder*="Notes"]', 'Weekly groceries');

    // Save Transaction
    await page.click('button:has-text("Save Expense")');

    // Wait for redirect to Dashboard
    await expect(page.locator('text=Available Balance')).toBeVisible();

    // Verify balance updated (since it's an expense and starting balance was 0, it should be -100)
    await expect(page.locator('text=-₹100.00').first()).toBeVisible();

    // Verify it appears in "This Month" section
    await expect(page.locator('text=Weekly groceries').first()).toBeVisible();

    // Click the transaction to open the details sheet
    await page.click('text=Weekly groceries');

    // Delete the transaction
    await page.click('button[aria-label="Delete"]');

    // Verify balance restored to ₹0.00
    await expect(page.locator('text=₹0.00').first()).toBeVisible();
  });
});
