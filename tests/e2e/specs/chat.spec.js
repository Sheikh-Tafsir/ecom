import { test, expect } from '@playwright/test';

const email = process.env.E2E_USER_EMAIL;
const password = process.env.E2E_USER_PASSWORD;

test.describe('Chat route and WebSocket connectivity', () => {
  test('blocks unauthenticated access to /chats', async ({ page }) => {
    await page.goto('/chats');
    await expect(page).toHaveURL(/\/auth\/login/);
  });

  test('opens /chats when authenticated without WebSocket handshake errors', async ({ page }) => {
    test.skip(!email || !password, 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD to test chat connectivity');

    const failedWs = [];
    page.on('response', (res) => {
      if (res.url().includes('/socket.io/') && res.status() >= 400) {
        failedWs.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto('/auth/login');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Sign In' }).click();

    await page.getByRole('link', { name: 'Chats', exact: true }).click();
    await expect(page).toHaveURL(/\/chats/);
    await expect(page.locator('body')).toBeVisible();
    expect(failedWs).toEqual([]);
  });
});
