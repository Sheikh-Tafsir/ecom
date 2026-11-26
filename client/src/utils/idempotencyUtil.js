import {v4 as uuidv4} from "uuid";

export const IDEMPOTENCY_HEADER = "Idempotency-Key"

const SESSION_STORAGE_ORDER_KEY = "idempotency_key_order"
const SESSION_STORAGE_PAYMENT_KEY_PREFIX = "idempotency_key_payment_"
const SESSION_STORAGE_STOCK_KEY = "idempotency_key_stock"

export const getOrderIdempotencyKey = () => {
    let value = sessionStorage.getItem(SESSION_STORAGE_ORDER_KEY);

    if (!value) {
        value = uuidv4();
        sessionStorage.setItem(SESSION_STORAGE_ORDER_KEY, value);
    }

    return value;
};

export const getPaymentIdempotencyKey = (orderId) => {
    if (!orderId) {
        return uuidv4();
    }

    const storageKey = `${SESSION_STORAGE_PAYMENT_KEY_PREFIX}${orderId}`;
    let value = sessionStorage.getItem(storageKey);

    if (!value) {
        value = uuidv4();
        sessionStorage.setItem(storageKey, value);
    }

    return value;
};

export const removeOrderIdempotencyKey = () => {
    sessionStorage.removeItem(SESSION_STORAGE_ORDER_KEY);
};

export const getStockIdempotencyKey = () => {
    let value = sessionStorage.getItem(SESSION_STORAGE_STOCK_KEY);

    if (!value) {
        value = uuidv4();
        sessionStorage.setItem(SESSION_STORAGE_STOCK_KEY, value);
    }

    return value;
};

export const removeStockIdempotencyKey = () => {
    sessionStorage.removeItem(SESSION_STORAGE_STOCK_KEY);
};

export const removePaymentIdempotencyKey = (orderId) => {
    if (!orderId) return;
    sessionStorage.removeItem(`${SESSION_STORAGE_PAYMENT_KEY_PREFIX}${orderId}`);
};

export const removeAllIdempotencyKeys = () => {
    removeOrderIdempotencyKey();
    removeStockIdempotencyKey();
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const key = sessionStorage.key(i);
        if (key?.startsWith(SESSION_STORAGE_PAYMENT_KEY_PREFIX)) {
            sessionStorage.removeItem(key);
        }
    }
};