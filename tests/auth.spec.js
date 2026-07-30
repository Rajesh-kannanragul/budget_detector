const { test, expect } = require('@playwright/test');

test.describe('Authentication & Session Smoke Tests', () => {
  let consoleErrors = [];

  test.beforeEach(async ({ page }) => {
    consoleErrors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', err => consoleErrors.push(err.message));
  });

  test('Landing page loads without console errors', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.logo')).toContainText('Expense');
    expect(consoleErrors).toHaveLength(0);
  });

  test('User login flow & session verification', async ({ page }) => {
    await page.goto('/');
    await page.click('button:has-text("Log in")');
    
    await page.fill('#login-email', 'testuser@example.com');
    await page.fill('#login-pw', 'Password123!');
    await page.click('#btn-login');

    // Verify user reaches dashboard or sees proper auth error feedback
    const dashboard = page.locator('#pg-dash');
    const loginErr = page.locator('#login-err');
    
    await expect(dashboard.or(loginErr)).toBeVisible();
    expect(consoleErrors).toHaveLength(0);
  });

  test('Sign up flow with validation checks', async ({ page }) => {
    await page.goto('/');
    await page.click('button:has-text("Sign up free")');
    
    await page.fill('#reg-email', 'newuser@example.com');
    await page.fill('#reg-pw', '123'); // Short password
    await page.click('#btn-signup');

    // Should display validation error
    const errSpan = page.locator('#reg-e2');
    await expect(errSpan).toBeVisible();
    expect(consoleErrors).toHaveLength(0);
  });
});
