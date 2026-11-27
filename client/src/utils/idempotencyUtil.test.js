import { describe, expect, it } from 'vitest';
import {
  getOrderIdempotencyKey,
  getPaymentIdempotencyKey,
  getStockIdempotencyKey,
  removeAllIdempotencyKeys,
  removeOrderIdempotencyKey,
  removePaymentIdempotencyKey,
  removeStockIdempotencyKey,
} from './idempotencyUtil';

describe('idempotencyUtil', () => {
  it('reuses order and stock idempotency keys until cleared', () => {
    const orderKey1 = getOrderIdempotencyKey();
    const orderKey2 = getOrderIdempotencyKey();
    expect(orderKey1).toBeTruthy();
    expect(orderKey2).toBe(orderKey1);

    const stockKey1 = getStockIdempotencyKey();
    expect(getStockIdempotencyKey()).toBe(stockKey1);

    removeOrderIdempotencyKey();
    expect(getOrderIdempotencyKey()).not.toBe(orderKey1);

    removeStockIdempotencyKey();
    expect(getStockIdempotencyKey()).not.toBe(stockKey1);
  });

  it('scopes payment idempotency keys per orderId and removes all keys cleanly', () => {
    const keyA = getPaymentIdempotencyKey('order-1');
    const keyB = getPaymentIdempotencyKey('order-2');
    expect(getPaymentIdempotencyKey('order-1')).toBe(keyA);
    expect(keyA).not.toBe(keyB);

    removePaymentIdempotencyKey('order-1');
    expect(getPaymentIdempotencyKey('order-1')).not.toBe(keyA);
    expect(getPaymentIdempotencyKey('order-2')).toBe(keyB);

    removeAllIdempotencyKeys();
    expect(sessionStorage.length).toBe(0);
  });
});
