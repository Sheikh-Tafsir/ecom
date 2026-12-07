import {useEffect} from "react";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {useNavigate} from "react-router-dom";

import {AuthenticatedAxios} from "@/services/http/Axios";
import {createListFetcher} from "@/services/api";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {ORDER_STATUS, PAYMENT_METHOD} from "@/constants/order.constants";
import {TOAST_TYPE} from "@/constants/app.constants";
import {ALL_SELECTED} from "@/utils/PaginationUtils";
import {handleErrors} from "@/utils/ErrorUtils";
import {toastify} from "@/common/toastify.js";
import {createPayment} from "@/features/order/orderApi";
import {useUserStore} from "@/store/useUserStore";
import {ORDER_STATUS_UPDATED_EVENT} from "@/services/realtime/socketEvents";
import {
    getOrderIdempotencyKey,
    IDEMPOTENCY_HEADER,
    removeAllIdempotencyKeys,
    removeOrderIdempotencyKey,
} from "@/utils/idempotencyUtil.js";

export const fetchOrders = createListFetcher("/orders", {
    mapParams: (p) => ({
        productName: p.productName || undefined,
        fromDate: p.fromDate || undefined,
        toDate: p.toDate || undefined,
        status: p.status == ALL_SELECTED ? undefined : p.status,
    }),
});

export const useDeliveryMen = ({enabled = true} = {}) =>
    useQuery({
        queryKey: queryKeys.users.deliveryMen,
        enabled,
        queryFn: async () => {
            const response = await AuthenticatedAxios.get("/users/staff/delivery-men");
            return response.data?.data || [];
        },
    });

/**
 * Provides mutations to update order status (admin/delivery), assign couriers, or cancel a pending order (customer).
 */
export const useOrderListMutations = () => {
    const queryClient = useQueryClient();

    const changeStatusMutation = useMutation({
        mutationFn: ({id, status, comment, deliveryManId}) =>
            AuthenticatedAxios.patch(`/orders/${id}/status`, {
                status,
                ...(comment ? {comment} : {}),
                ...(deliveryManId ? {deliveryManId} : {}),
            }),
        onSuccess: async (_res, {id, status}) => {
            await Promise.all([
                queryClient.invalidateQueries({queryKey: queryKeys.orders.all}),
                queryClient.invalidateQueries({queryKey: queryKeys.orders.detail(id)}),
                queryClient.invalidateQueries({queryKey: queryKeys.chats.all}),
            ]);
            toastify(TOAST_TYPE.SUCCESS, `Order #${id} status changed to ${status}`);
        },
        onError: (error) => {
            toastify(
                TOAST_TYPE.ERROR,
                error?.response?.data?.errors?.global?.[0]
                || error?.response?.data?.message
                || "Failed to update order"
            );
        },
    });

    const assignCourierMutation = useMutation({
        mutationFn: ({id, deliveryManId, comment}) =>
            AuthenticatedAxios.put(`/orders/${id}/delivery-man`, {deliveryManId, comment}),
        onSuccess: async (_res, {id}) => {
            await Promise.all([
                queryClient.invalidateQueries({queryKey: queryKeys.orders.all}),
                queryClient.invalidateQueries({queryKey: queryKeys.orders.detail(id)}),
                queryClient.invalidateQueries({queryKey: queryKeys.chats.all}),
            ]);
            toastify(TOAST_TYPE.SUCCESS, "Courier assigned and delivery chat synchronized");
        },
        onError: (error) => {
            toastify(
                TOAST_TYPE.ERROR,
                error?.response?.data?.errors?.global?.[0]
                || error?.response?.data?.message
                || "Failed to assign courier"
            );
        },
    });

    const cancelOrderMutation = useMutation({
        mutationFn: (id) => AuthenticatedAxios.patch(`/orders/${id}/cancel`),
        onSuccess: async (_res, id) => {
            await Promise.all([
                queryClient.invalidateQueries({queryKey: queryKeys.orders.all}),
                queryClient.invalidateQueries({queryKey: queryKeys.chats.all}),
            ]);
            toastify(TOAST_TYPE.SUCCESS, `Cancelled order #${id}`);
        },
        onError: (error) => {
            toastify(
                TOAST_TYPE.ERROR,
                error?.response?.data?.errors?.global?.[0]
                || error?.response?.data?.message
                || "Failed to cancel order"
            );
        },
    });

    return {changeStatusMutation, assignCourierMutation, cancelOrderMutation};
};

/**
 * Refreshes order list queries automatically when an order status event arrives over Socket.IO.
 */
export const useOrderListRealtime = () => {
    const queryClient = useQueryClient();
    const socket = useUserStore((state) => state.socket);

    useEffect(() => {
        if (!socket) return undefined;

        const handleStatusUpdate = () => {
            queryClient.invalidateQueries({queryKey: queryKeys.orders.all});
        };

        socket.on(ORDER_STATUS_UPDATED_EVENT, handleStatusUpdate);
        return () => {
            socket.off(ORDER_STATUS_UPDATED_EVENT, handleStatusUpdate);
        };
    }, [socket, queryClient]);
};

/**
 * Provides checkout mutation supporting both Cash on Delivery and bKash payment initiation.
 */
export const useCreateOrder = ({
    cart,
    user,
    setError,
    onCleanup,
} = {}) => {
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    return useMutation({
        mutationFn: async (data) => {
            const idempotencyKey = getOrderIdempotencyKey();
            const response = await AuthenticatedAxios.post(
                "/orders",
                {
                    items: cart,
                    name: user?.name,
                    ...data,
                },
                {
                    headers: {
                        [IDEMPOTENCY_HEADER]: idempotencyKey,
                    },
                }
            );

            const order = response.data.data;

            if (data.paymentMethod === PAYMENT_METHOD.CASH_ON_DELIVERY) {
                return {order, isCod: true};
            }

            try {
                const paymentUrl = await createPayment(order, user?.id);
                return {order, isCod: false, paymentUrl};
            } catch (paymentError) {
                return {
                    order,
                    isCod: false,
                    paymentFailed: true,
                    preservePaymentKey: !paymentError?.response,
                };
            }
        },
        onSuccess: async (result) => {
            onCleanup?.(result.preservePaymentKey);
            await queryClient.invalidateQueries({queryKey: queryKeys.orders.all});

            if (result.paymentFailed) {
                navigate(`/payment-failed?orderId=${result.order.id}`);
            } else if (result.isCod) {
                toastify(TOAST_TYPE.SUCCESS, "Order placed successfully!");
                navigate(`/orders/${result.order.id}`);
            } else if (result.paymentUrl) {
                toastify(TOAST_TYPE.SUCCESS, "Order placed! Redirecting to payment...");
                window.location.assign(result.paymentUrl);
            } else {
                navigate(`/payment-failed?orderId=${result.order.id}`);
            }
        },
        onError: (error) => {
            handleErrors(error, setError);
            if (!error?.response?.data?.errors) {
                toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || "Order placement failed!");
            }
            if (error?.response) {
                removeOrderIdempotencyKey();
            }
        },
    });
};

export const DELIVERY_VISIBLE_STATUSES = [
    ORDER_STATUS.SHIPPED,
    ORDER_STATUS.DELIVERED,
    ORDER_STATUS.RETURNED,
];

export {removeAllIdempotencyKeys, removeOrderIdempotencyKey};
