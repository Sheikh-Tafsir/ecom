import { test, expect } from '@playwright/test';

const userEmail = process.env.E2E_USER_EMAIL;
const userPassword = process.env.E2E_USER_PASSWORD;

const ISO_UTC_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

test.describe('Cross-service public API contracts', () => {
  test('GET /api/products returns paginated ApiResponse<T> with security headers', async ({ request }) => {
    const res = await request.get('/api/products?size=3');
    expect(res.status()).toBe(200);

    const headers = res.headers();
    expect((headers['x-content-type-options'] || '').toLowerCase()).toContain('nosniff');
    expect(headers['x-frame-options']).toBeTruthy();
    expect(headers['strict-transport-security']).toContain('max-age=');
    expect(headers['x-request-id']).toBeTruthy();

    const body = await res.json();
    expect(typeof body.message).toBe('string');
    expect(body.errors).toBeUndefined();
    expect(Array.isArray(body.data?.content)).toBe(true);
    if (body.data.content.length > 0) {
      const product = body.data.content[0];
      expect(typeof product.id).toBe('string');
      expect(typeof product.name).toBe('string');
      expect(typeof product.price).toBe('number');
    }
  });

  test('GET /api/categories and /api/faqs return ApiResponse<T> and UTC ISO-8601 Instant timestamps', async ({ request }) => {
    const categoriesRes = await request.get('/api/categories');
    expect(categoriesRes.status()).toBe(200);
    const categoriesBody = await categoriesRes.json();
    expect(typeof categoriesBody.message).toBe('string');
    expect(Array.isArray(categoriesBody.data)).toBe(true);
    if (categoriesBody.data.length > 0 && categoriesBody.data[0].createdAt) {
      expect(categoriesBody.data[0].createdAt).toMatch(ISO_UTC_REGEX);
    }

    const faqsRes = await request.get('/api/faqs');
    expect(faqsRes.status()).toBe(200);
    const faqsBody = await faqsRes.json();
    expect(typeof faqsBody.message).toBe('string');
    expect(faqsBody.data).toBeTruthy();
  });

  test('POST /api/products/assistant/filter validates input and returns structured assistant envelope', async ({ request }) => {
    const okRes = await request.post('/api/products/assistant/filter', {
      data: { message: 'show shirts under 2000', currentFilters: {} },
    });
    expect(okRes.status()).toBe(200);
    const okBody = await okRes.json();
    expect(typeof okBody.message).toBe('string');
    expect(typeof okBody.data?.reply).toBe('string');
    expect(typeof okBody.data?.applyFilters).toBe('boolean');
    expect(Array.isArray(okBody.data?.appliedLabels)).toBe(true);

    const blankRes = await request.post('/api/products/assistant/filter', {
      data: { message: '   ' },
    });
    expect(blankRes.status()).toBe(422);
    const blankBody = await blankRes.json();
    expect(blankBody.errors?.message?.length).toBeGreaterThan(0);

    const oversizedRes = await request.post('/api/products/assistant/filter', {
      data: { message: 'x'.repeat(501) },
    });
    expect(oversizedRes.status()).toBe(422);
    const oversizedBody = await oversizedRes.json();
    expect(oversizedBody.errors?.message?.length).toBeGreaterThan(0);
  });

  test('POST /api/auth/login returns 422 field errors for invalid fields and 400 for malformed JSON', async ({ request }) => {
    const invalidFields = await request.post('/api/auth/login', {
      data: { email: 'not-an-email', password: '123' },
    });
    expect(invalidFields.status()).toBe(422);
    const validationBody = await invalidFields.json();
    expect(validationBody.errors?.email?.length).toBeGreaterThan(0);
    expect(validationBody.errors?.password?.length).toBeGreaterThan(0);

    const malformedJson = await request.post('/api/auth/login', {
      headers: { 'Content-Type': 'application/json' },
      data: '{broken-json',
    });
    expect(malformedJson.status()).toBe(400);
    const malformedBody = await malformedJson.json();
    expect(malformedBody.errors?.global?.length).toBeGreaterThan(0);

    // Missing required parameter and unsupported method map cleanly to 4xx (never 500)
    const missingParamRes = await request.get('/api/products/search');
    expect(missingParamRes.status()).toBe(400);
    const missingParamBody = await missingParamRes.json();
    expect(missingParamBody.errors?.global?.length).toBeGreaterThan(0);

    const wrongMethodRes = await request.delete('/api/categories');
    expect([401, 403, 405]).toContain(wrongMethodRes.status());
  });
});

test.describe('Cross-service authenticated API contracts', () => {
  test('logs in, fetches profile, orders (UTC timestamps), notifications, and chats across Gateway -> Server/Chat-Server', async ({
    playwright,
    baseURL,
  }) => {
    test.skip(!userEmail || !userPassword, 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD to run authenticated API contract tests');

    const ctx = await playwright.request.newContext({ baseURL, ignoreHTTPSErrors: true });
    try {
      const loginRes = await ctx.post('/api/auth/login', {
        data: { email: userEmail, password: userPassword },
      });
      expect(loginRes.status()).toBe(200);
      const setCookie = loginRes.headers()['set-cookie'] || '';
      expect(setCookie.toLowerCase()).toContain('httponly');

      const loginBody = await loginRes.json();
      const token = loginBody.data;
      expect(typeof token).toBe('string');
      const authHeaders = { Authorization: `Bearer ${token}` };

      const profileRes = await ctx.get('/api/profile', { headers: authHeaders });
      expect(profileRes.status()).toBe(200);
      const profileBody = await profileRes.json();
      expect(profileBody.data?.email).toBeTruthy();

      const ordersRes = await ctx.get('/api/orders', { headers: authHeaders });
      expect(ordersRes.status()).toBe(200);
      const ordersBody = await ordersRes.json();
      expect(Array.isArray(ordersBody.data?.content)).toBe(true);
      if (ordersBody.data.content.length > 0 && ordersBody.data.content[0].createdAt) {
        expect(ordersBody.data.content[0].createdAt).toMatch(ISO_UTC_REGEX);
      }

      const notifRes = await ctx.get('/api/notifications/unread-count', { headers: authHeaders });
      expect(notifRes.status()).toBe(200);
      const notifBody = await notifRes.json();
      expect(typeof notifBody.data?.unreadCount).toBe('number');

      const chatsRes = await ctx.get('/api/chats', { headers: authHeaders });
      expect(chatsRes.status()).toBe(200);
      const chatsBody = await chatsRes.json();
      expect(typeof chatsBody.message).toBe('string');
      expect(Array.isArray(chatsBody.data?.chats)).toBe(true);
    } finally {
      await ctx.dispose();
    }
  });
});
