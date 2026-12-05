import { AuthenticatedAxios } from "@/services/http/Axios";
import { TOAST_TYPE } from "@/constants/app.constants";
import {
    getPaymentIdempotencyKey,
    IDEMPOTENCY_HEADER,
    removePaymentIdempotencyKey,
} from "@/utils/idempotencyUtil.js";
import { toastify } from "@/common/toastify.js";

/**
 * Initiates a bKash payment session for an existing order using a per-order
 * idempotency key. Clears the key once a redirect URL is obtained or on a
 * server-rejected response so subsequent retries generate a fresh session.
 */
export const createPayment = async (order, userId) => {
    try {
        const response = await AuthenticatedAxios.post("/payment", {
            userId,
            orderId: order?.id,
            amount: order?.totalPrice,
            payerReference: order?.phone,
        }, {
            headers: {
                [IDEMPOTENCY_HEADER]: getPaymentIdempotencyKey(order?.id),
            },
        });

        removePaymentIdempotencyKey(order?.id);
        return response.data.data;
    } catch (error) {
        if (error.response) {
            removePaymentIdempotencyKey(order?.id);
        }
        toastify(TOAST_TYPE.ERROR, "Payment Failed!");
        throw error;
    }
};

/**
 * Fetches an order by ID and initiates a fresh bKash payment redirect for retry flows.
 */
export const retryOrderPayment = async (orderId, userId) => {
    const response = await AuthenticatedAxios.get(`/orders/${orderId}`);
    const order = response.data?.data;

    toastify(TOAST_TYPE.INFO, "Initiating payment retry...");
    return createPayment(order, userId);
};
