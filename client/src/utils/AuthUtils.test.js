import { describe, expect, it } from 'vitest';
import { PERMISSION } from '@/constants/auth.constants';
import {
  getAccessToken,
  hasPermission,
  hasSessionHint,
  isAdmin,
  removeAccessToken,
  saveAccessToken,
} from './AuthUtils';

function createFakeJwt(payload) {
  const encode = (obj) =>
    btoa(JSON.stringify(obj)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

describe('AuthUtils', () => {
  it('stores access token in memory, sets session hint, decodes user, and clears cleanly', () => {
    removeAccessToken();
    expect(getAccessToken()).toBeNull();
    expect(hasSessionHint()).toBe(false);

    const token = createFakeJwt({
      sub: 'user-1',
      email: 'alice@example.com',
      permissions: [PERMISSION.ADMIN_ACCESS],
    });

    const decoded = saveAccessToken(token);
    expect(decoded.email).toBe('alice@example.com');
    expect(getAccessToken()).toBe(token);
    expect(hasSessionHint()).toBe(true);

    removeAccessToken();
    expect(getAccessToken()).toBeNull();
    expect(hasSessionHint()).toBe(false);
  });

  it('evaluates array and comma/space-delimited permissions and admin status', () => {
    expect(hasPermission({ permissions: [PERMISSION.ADMIN_ACCESS] }, PERMISSION.ADMIN_ACCESS)).toBe(true);
    expect(
      hasPermission({ permissions: `${PERMISSION.DELIVERY_MAN_ACCESS}, ${PERMISSION.SUPER_ADMIN_ACCESS}` }, [
        PERMISSION.ADMIN_ACCESS,
        PERMISSION.SUPER_ADMIN_ACCESS,
      ])
    ).toBe(true);
    expect(hasPermission({ permissions: ['read:orders'] }, [PERMISSION.ADMIN_ACCESS])).toBe(false);

    expect(isAdmin({ permissions: [PERMISSION.ADMIN_ACCESS] })).toBe(true);
    expect(isAdmin({ permissions: [PERMISSION.DELIVERY_MAN_ACCESS] })).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });
});
