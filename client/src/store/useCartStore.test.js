import { describe, expect, it } from 'vitest';
import { useCartStore } from './useCartStore';

describe('useCartStore', () => {
  it('adds items, increments quantity on duplicate product, updates, and computes totals', () => {
    useCartStore.getState().clearCart();

    const phone = { id: 'p1', name: 'Phone', description: '5G', image: 'a.jpg', price: 500, quantity: 10 };
    const book = { id: 'p2', name: 'Book', description: 'JS', images: [{ image: 'b.jpg' }], price: 25, quantity: 5 };

    expect(useCartStore.getState().addToCart(phone, 1)).toBe(1);
    expect(useCartStore.getState().addToCart(phone, 2)).toBe(0);
    expect(useCartStore.getState().addToCart(book, 2)).toBe(1);

    expect(useCartStore.getState().getCartCount()).toBe(5);
    expect(useCartStore.getState().getCartTotal()).toBe(500 * 3 + 25 * 2);

    useCartStore.getState().updateQuantity('p2', 0);
    expect(useCartStore.getState().cart).toHaveLength(1);
    expect(useCartStore.getState().getCartTotal()).toBe(1500);

    useCartStore.getState().removeFromCart('p1');
    expect(useCartStore.getState().cart).toEqual([]);
  });
});
