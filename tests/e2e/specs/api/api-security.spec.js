import { createHmac } from 'node:crypto';
import { test, expect } from '@playwright/test';

const userEmail = process.env.E2E_USER_EMAIL;
const userPassword = process.env.E2E_USER_PASSWORD;

function forgeJwt(payload, secret) {
  const encode = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const signingInput = `${encode({ alg: 'HS512', typ: 'JWT' })}.${encode(payload)}`;
  if (!secret) {
    return `${encode({ alg: 'none', typ: 'JWT' })}.${encode(payload)}.`;
  }
  const sig = createHmac('sha512', secret).update(signingInput).digest('base64url');
  return `${signingInput}.${sig}`;
}

test.describe('Cross-service API security boundaries & abuse prevention', () => {
  test('rejects unauthenticated access to protected endpoints across Server and Chat-Server', async ({ request }) => {
    for (const path of ['/api/orders', '/api/profile', '/api/users', '/api/sales', '/api/notifications', '/api/chats']) {
      const res = await request.get(path);
      expect(res.status(), `Expected 401 for unauthenticated ${path}`).toBe(401);
      const body = await res.json();
      expect(body.status === 401 || Array.isArray(body.errors?.global)).toBe(true);
      expect(typeof (body.error || body.errors?.global?.[0])).toBe('string');
    }
  });

  test('rejects forged, unsigned (alg=none), and malformed Bearer JWT tokens with 401', async ({ request }) => {
    const sampleClaims = {
      sub: '00000000-0000-0000-0000-000000000001',
      id: '00000000-0000-0000-0000-000000000001',
      status: 'Active',
      permissions: ['super_admin:access'],
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 300,
    };

    const badTokens = [
      'not-even-a-jwt',
      forgeJwt(sampleClaims, null),
      forgeJwt(sampleClaims, 'attacker-wrong-hmac-secret-key-for-testing-123456'),
    ];

    for (const token of badTokens) {
      const orderRes = await request.get('/api/orders', {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(orderRes.status()).toBe(401);

      const chatRes = await request.get('/api/chats', {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(chatRes.status()).toBe(401);
    }
  });

  test('blocks external callers from internal service routes and internal docs/actuator endpoints', async ({ request }) => {
    const internalPaths = [
      { method: 'get', path: '/api/internal/orders/00000000-0000-0000-0000-000000000001/tracking-access?userId=00000000-0000-0000-0000-000000000002' },
      { method: 'get', path: '/api/internal/orders/00000000-0000-0000-0000-000000000001/delivery-participants' },
      { method: 'post', path: '/api/internal/users/batch', data: ['00000000-0000-0000-0000-000000000001'] },
      { method: 'get', path: '/api/internal/users/00000000-0000-0000-0000-000000000001/access' },
      { method: 'post', path: '/api/chats/internal/delivery/sync', data: {} },
      { method: 'get', path: '/api/actuator/env' },
    ];

    for (const item of internalPaths) {
      const options = {
        headers: { 'X-Internal-Service-Key': 'forged-internal-service-key' },
        ...(item.data !== undefined ? { data: item.data } : {}),
      };
      const res = item.method === 'post' ? await request.post(item.path, options) : await request.get(item.path, options);
      expect([401, 403], `Expected 401/403 for external ${item.path}, got ${res.status()}`).toContain(res.status());
    }

    for (const blockedEdgePath of ['/v3/api-docs', '/swagger-ui.html', '/chats/v3/api-docs', '/actuator/env']) {
      const res = await request.get(blockedEdgePath);
      expect([403, 404], `Expected nginx edge block on ${blockedEdgePath}`).toContain(res.status());
    }
  });

  test('handles SQL injection, traversal, and malformed UUID probes cleanly without 5xx or stack leakage', async ({ request }) => {
    const apiProbes = [
      '/api/products/not-a-uuid',
      "/api/products/' OR 1=1;--",
      '/api/products/%2e%2e%2fetc%2fpasswd',
      '/api/orders/not-a-uuid',
    ];

    for (const probePath of apiProbes) {
      const res = await request.get(probePath);
      expect(res.status(), `Unexpected 5xx for probe ${probePath}`).toBeLessThan(500);
      expect([400, 401, 403, 404]).toContain(res.status());
      const raw = await res.text();
      expect(raw).not.toMatch(/java\.lang\.|org\.springframework\.|root:x:0:0/);
    }

    // Multi-segment traversal out of /api falls back only to static SPA shell, never filesystem leak
    const edgeTraversal = await request.get('/api/products/..%2F..%2Fetc%2Fpasswd');
    expect(edgeTraversal.status()).toBeLessThan(500);
    expect(await edgeTraversal.text()).not.toContain('root:x:0:0');
  });

  test('does not reflect arbitrary untrusted CORS origins', async ({ request }) => {
    const res = await request.fetch('/api/categories', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://evil-attacker.example.com',
        'Access-Control-Request-Method': 'GET',
      },
    });
    const allowOrigin = res.headers()['access-control-allow-origin'];
    expect(allowOrigin).not.toBe('https://evil-attacker.example.com');
    expect(allowOrigin).not.toBe('*');
  });
});

test.describe('Authenticated RBAC, IDOR, internal-key denial & JWT revocation lifecycle', () => {
  test('enforces RBAC, IDOR bounds, and token revocation on logout across Gateway -> Server & Chat-Server', async ({
    playwright,
    baseURL,
  }) => {
    test.skip(!userEmail || !userPassword, 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD to test authenticated security flows');

    const ctx = await playwright.request.newContext({ baseURL, ignoreHTTPSErrors: true });
    try {
      const loginRes = await ctx.post('/api/auth/login', {
        data: { email: userEmail, password: userPassword },
      });
      expect(loginRes.status()).toBe(200);
      const loginBody = await loginRes.json();
      const token = loginBody.data;
      const authHeaders = { Authorization: `Bearer ${token}` };

      const profileRes = await ctx.get('/api/profile', { headers: authHeaders });
      expect(profileRes.status()).toBe(200);
      const roles = (await profileRes.json()).data?.roles || [];
      if (!roles.some((r) => /admin/i.test(r))) {
        for (const adminPath of ['/api/users', '/api/roles', '/api/sales', '/api/chats/support/inbox']) {
          const rbacRes = await ctx.get(adminPath, { headers: authHeaders });
          expect(rbacRes.status(), `Expected 403 RBAC denial on ${adminPath}`).toBe(403);
        }
      }

      // Authenticated regular user must still be blocked by Gateway on /api/internal/** and /api/chats/internal/**
      const internalOrderRes = await ctx.get(
        '/api/internal/orders/00000000-0000-0000-0000-000000000001/delivery-participants',
        { headers: authHeaders }
      );
      expect(internalOrderRes.status()).toBe(403);

      const internalChatRes = await ctx.post('/api/chats/internal/delivery/sync', {
        headers: authHeaders,
        data: {},
      });
      expect(internalChatRes.status()).toBe(403);

      // Non-existent/unauthorized random order & chat IDs must never leak data
      const missingOrderRes = await ctx.get('/api/orders/00000000-0000-0000-0000-000000000099', {
        headers: authHeaders,
      });
      expect([403, 404]).toContain(missingOrderRes.status());

      const missingChatRes = await ctx.get('/api/chats/00000000-0000-0000-0000-000000000099', {
        headers: authHeaders,
      });
      expect([403, 404]).toContain(missingChatRes.status());

      // Refresh rotation issues a fresh valid access token while rotating the refresh token
      const refreshRes = await ctx.post('/api/auth/access-token/refresh');
      expect(refreshRes.status()).toBe(200);
      const rotatedToken = (await refreshRes.json()).data;
      expect(typeof rotatedToken).toBe('string');

      // Logout revokes the token JTI and clears the refresh cookie across Gateway/Server/Chat-Server
      const logoutRes = await ctx.post('/api/auth/logout', {
        headers: { Authorization: `Bearer ${rotatedToken}` },
      });
      expect(logoutRes.status()).toBe(200);

      const postLogoutOrderRes = await ctx.get('/api/orders', {
        headers: { Authorization: `Bearer ${rotatedToken}` },
      });
      expect(postLogoutOrderRes.status()).toBe(401);

      const postLogoutChatRes = await ctx.get('/api/chats', {
        headers: { Authorization: `Bearer ${rotatedToken}` },
      });
      expect(postLogoutChatRes.status()).toBe(401);

      const postLogoutRefreshRes = await ctx.post('/api/auth/access-token/refresh');
      expect(postLogoutRefreshRes.status()).toBe(401);
    } finally {
      await ctx.dispose();
    }
  });
});
