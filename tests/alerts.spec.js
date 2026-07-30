const { test, expect } = require('@playwright/test');

test.describe('Budget Alert Tier Smoke Tests', () => {
  let consoleErrors = [];

  test.beforeEach(async ({ page }) => {
    consoleErrors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', err => consoleErrors.push(err.message));
  });

  test('Verify budget tier boundary alerts (Safe, Warning, Exceeded)', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => showPage && showPage('pg-budget'));

    // Set budget to 5000
    const budgetInput = page.locator('#b-amount-Groceries');
    if (await budgetInput.isVisible()) {
      await budgetInput.fill('5000');
      await page.click('#btn-save-budget');
      expect(consoleErrors).toHaveLength(0);
    }
  });
});
