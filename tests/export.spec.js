const { test, expect } = require('@playwright/test');

test.describe('CSV Export Smoke Tests', () => {
  let consoleErrors = [];

  test.beforeEach(async ({ page }) => {
    consoleErrors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', err => consoleErrors.push(err.message));
  });

  test('Export CSV triggers download event without console errors', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => showPage && showPage('pg-dash'));

    const exportBtn = page.locator('#btn-export-csv');
    if (await exportBtn.isVisible()) {
      const downloadPromise = page.waitForEvent('download');
      await exportBtn.click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toContain('.csv');
      expect(consoleErrors).toHaveLength(0);
    }
  });
});
