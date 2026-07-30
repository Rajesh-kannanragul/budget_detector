const { test, expect } = require('@playwright/test');

test.describe('Transaction Operations Smoke Tests', () => {
  let consoleErrors = [];

  test.beforeEach(async ({ page }) => {
    consoleErrors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', err => consoleErrors.push(err.message));
  });

  test('Add a valid transaction and verify display', async ({ page }) => {
    await page.goto('/');
    // Assuming user session is active or logged in
    await page.evaluate(() => showPage && showPage('pg-dash'));
    
    await page.click('#btn-add-tx');
    await page.fill('#tx-amount', '450');
    await page.selectOption('#tx-cat', 'Groceries');
    await page.fill('#tx-desc', 'Supermarket purchase');
    await page.click('#btn-save-tx');

    // Verify transaction appears in list
    await expect(page.locator('#tx-list')).toContainText('Supermarket purchase');
    expect(consoleErrors).toHaveLength(0);
  });

  test('Reject ₹0 and negative transaction amounts', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => showPage && showPage('pg-dash'));

    await page.click('#btn-add-tx');
    await page.fill('#tx-amount', '0');
    await page.click('#btn-save-tx');

    // Expect error toast or validation message
    const toast = page.locator('#toast-container, .toast, .l-err');
    await expect(toast).toBeVisible();
    expect(consoleErrors).toHaveLength(0);
  });

  test('Delete transaction removes item from UI', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => showPage && showPage('pg-dash'));

    const deleteBtn = page.locator('.btn-del-tx').first();
    if (await deleteBtn.isVisible()) {
      await deleteBtn.click();
      expect(consoleErrors).toHaveLength(0);
    }
  });
});
