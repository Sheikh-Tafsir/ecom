import { test, expect } from '@playwright/test';

test.describe('Public catalog and guest cart', () => {
  test('browses products, opens product details, and adds item to guest cart', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Products', exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'Products', exact: true }).click();
    await expect(page).toHaveURL(/\/products/);
    await expect(page.getByRole('heading', { name: 'Explore Products' })).toBeVisible();

    const firstProductLink = page.locator('a[href^="/products/"]').first();
    await expect(firstProductLink).toBeVisible();
    await firstProductLink.click();

    await expect(page).toHaveURL(/\/products\/.+/);
    await expect(page.getByRole('button', { name: /^back$/i })).toBeVisible();
    const addToCartBtn = page.getByRole('button', { name: /add to cart/i });
    await expect(addToCartBtn).toBeVisible();
    await addToCartBtn.click();

    await page.locator('a[href="/cart"]').first().click();
    await expect(page).toHaveURL(/\/cart/);
    await expect(page.getByRole('heading', { name: 'Shopping Cart' })).toBeVisible();
    await expect(page.getByRole('button', { name: /login to checkout/i })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
