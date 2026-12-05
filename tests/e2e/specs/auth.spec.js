import { test, expect } from '@playwright/test';

const email = process.env.E2E_USER_EMAIL;
const password = process.env.E2E_USER_PASSWORD;

test.describe('Authentication and route protection', () => {
  test('redirects unauthenticated users from protected routes to login', async ({ page }) => {
    await page.goto('/orders');
    await expect(page).toHaveURL(/\/auth\/login/);
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  });

  test('rejects invalid credentials on login form', async ({ page }) => {
    await page.goto('/auth/login');
    await page.locator('#email').fill('invalid-e2e@example.com');
    await page.locator('#password').fill('WrongPass123');
    await page.getByRole('button', { name: 'Sign In' }).click();

    await expect(page).toHaveURL(/\/auth\/login/);
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  });

  test('logs in, persists session across reload, and logs out', async ({ page }) => {
    test.skip(!email || !password, 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD to test authenticated login');

    await page.goto('/auth/login');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Sign In' }).click();

    await expect(page).not.toHaveURL(/\/auth\/login/);
    await expect(page.getByRole('link', { name: 'Chats', exact: true })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('link', { name: 'Chats', exact: true })).toBeVisible();

    const userMenuButton = page.locator('nav button').filter({ hasText: /\w+/ }).last();
    await userMenuButton.click();
    await page.getByRole('menuitem', { name: /logout/i }).or(page.getByRole('button', { name: /logout/i })).click();

    await expect(page.getByRole('link', { name: 'Login', exact: true })).toBeVisible();
  });
});
