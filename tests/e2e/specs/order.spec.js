import { test, expect } from '@playwright/test';

const email = process.env.E2E_USER_EMAIL;
const password = process.env.E2E_USER_PASSWORD;
const submitOrder = process.env.E2E_SUBMIT_ORDER === '1';

test.describe('Cart and checkout flow', () => {
  test('validates checkout form and optionally submits COD order', async ({ page }) => {
    test.skip(!email || !password, 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD to test checkout');

    await page.goto('/auth/login');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByRole('link', { name: 'Chats', exact: true })).toBeVisible();

    await page.goto('/products');
    await page.locator('a[href^="/products/"]').first().click();
    await expect(page).toHaveURL(/\/products\/.+/);
    await expect(page.getByRole('button', { name: /^back$/i })).toBeVisible();
    await page.getByRole('button', { name: /add to cart/i }).click();

    await page.goto('/cart');
    await expect(page.getByRole('button', { name: /checkout now/i })).toBeVisible();
    await page.getByRole('button', { name: /checkout now/i }).click();

    await expect(page).toHaveURL(/\/orders\/create/);
    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();

    await page.getByRole('button', { name: /place order now/i }).click();
    await expect(page.getByText('Phone number must be 11 digits')).toBeVisible();
    await expect(page.getByText('Address must be at least 5 characters')).toBeVisible();

    if (submitOrder) {
      await page.getByPlaceholder('+1 (555) 000-0000').fill('01700000000');
      await page.getByPlaceholder('123 Education St, Knowledge City').fill('123 E2E Test Avenue, Dhaka');
      await page.getByRole('button', { name: /place order now/i }).click();
      await expect(page).toHaveURL(/\/orders\/.+/);
    }
  });
});
