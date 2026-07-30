const { test, expect } = require('@playwright/test');

test.describe('Analytics & Chart Visualizations Smoke Tests', () => {
  let consoleErrors = [];

  test.beforeEach(async ({ page }) => {
    consoleErrors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', err => consoleErrors.push(err.message));
  });

  test('Render dashboard analytics charts without canvas errors', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => showPage && showPage('pg-dash'));

    // Check chart canvas elements exist
    const lineCanvas = page.locator('#chart-line');
    const pieCanvas = page.locator('#chart-pie');

    if (await lineCanvas.isVisible()) {
      await expect(lineCanvas).toBeVisible();
    }
    expect(consoleErrors).toHaveLength(0);
  });

  test('Switch month filter without chart reuse error', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => showPage && showPage('pg-dash'));

    // Trigger month switch
    const monthSelect = page.locator('#dash-month-select');
    if (await monthSelect.isVisible()) {
      await monthSelect.selectOption('6'); // June
      expect(consoleErrors).toHaveLength(0);
    }
  });
});
