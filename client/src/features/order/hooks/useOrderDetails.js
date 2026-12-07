import {useEffect, useState} from "react";
import {useNavigate} from "react-router-dom";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";

import {AuthenticatedAxios} from "@/services/http/Axios";
import {createPayment} from "@/features/order/orderApi";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {ORDER_STATUS, PAYMENT_METHOD} from "@/constants/order.constants";
import {PERMISSION} from "@/constants/auth.constants";
import {TOAST_TYPE} from "@/constants/app.constants";
import {hasPermission, isAdmin} from "@/utils/AuthUtils";
import {toastify} from "@/common/toastify.js";
import {useUserStore} from "@/store/useUserStore";

const fetchOrder = async (id) => {
    const response = await AuthenticatedAxios.get(`/orders/${id}`);
    return response.data.data;
};

const fetchOrderPayment = async (id) => {
    const response = await AuthenticatedAxios.get(`/payment/order/${id}`);
    return response.data.data;
};

export const useOrderDetails = (id) => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const {user} = useUserStore();

    const [isPaying, setIsPaying] = useState(false);
    const [isSupportLoading, setIsSupportLoading] = useState(false);
    const [bkashQueryResult, setBkashQueryResult] = useState(null);

    const userIsAdmin = isAdmin(user);
    const userIsDelivery = hasPermission(user, PERMISSION.DELIVERY_MAN_ACCESS) && !userIsAdmin;

    const {
        data: order = {},
        isPending: isInitialLoading,
        isFetching: isPageFetching,
        isError,
    } = useQuery({
        enabled: Boolean(id),
        queryKey: queryKeys.orders.detail(id),
        queryFn: () => fetchOrder(id),
    });

    const isOwner = Boolean(user?.id && order?.userId && String(user.id) === String(order.userId));
    const isBkashOrder = order?.paymentMethod === PAYMENT_METHOD.BKASH;

    const {data: paymentSummary} = useQuery({
        enabled: Boolean(id && isBkashOrder && (userIsAdmin || isOwner)),
        queryKey: queryKeys.orders.payment(id),
        queryFn: () => fetchOrderPayment(id),
    });

    useEffect(() => {
        if (!isError) return;
        toastify(TOAST_TYPE.ERROR, "Failed to show order");
    }, [isError]);

    const refreshOrder = async () => {
        await Promise.all([
            queryClient.invalidateQueries({queryKey: queryKeys.orders.detail(id)}),
            queryClient.invalidateQueries({queryKey: queryKeys.orders.all}),
            queryClient.invalidateQueries({queryKey: queryKeys.orders.payment(id)}),
        ]);
    };

    const cancelMutation = useMutation({
        mutationFn: () => AuthenticatedAxios.patch(`/orders/${id}/cancel`),
        onSuccess: async () => {
            toastify(TOAST_TYPE.SUCCESS, "Order cancelled");
            await refreshOrder();
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, err?.response?.data?.message || "Failed to cancel order");
        },
    });

    const statusMutation = useMutation({
        mutationFn: ({status, comment}) =>
            AuthenticatedAxios.patch(`/orders/${id}/status`, {status, comment}),
        onSuccess: async (_res, {status}) => {
            toastify(TOAST_TYPE.SUCCESS, `Order updated to ${status}`);
            await refreshOrder();
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, err?.response?.data?.message || "Failed to update order status");
        },
    });

    const queryBkashMutation = useMutation({
        mutationFn: (paymentIntentId) =>
            AuthenticatedAxios.get(`/payment/query/${encodeURIComponent(paymentIntentId)}`),
        onSuccess: (res) => {
            setBkashQueryResult(res.data?.data ?? res.data);
            toastify(TOAST_TYPE.SUCCESS, "bKash payment queried");
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, err?.response?.data?.message || "Failed to query bKash payment");
        },
    });

    const refundMutation = useMutation({
        mutationFn: async (reason) => {
            const response = await AuthenticatedAxios.post("/payment/refund", null, {
                params: {
                    paymentID: paymentSummary?.paymentIntentId,
                    trxID: paymentSummary?.transactionId,
                    amount: String(paymentSummary?.amount ?? order?.totalPrice),
                    reason: reason || "Customer request",
                },
            });
            return response.data?.data ?? response.data;
        },
        onSuccess: async (_data, reason) => {
            toastify(TOAST_TYPE.SUCCESS, "bKash refund submitted");
            if ([ORDER_STATUS.ACCEPTED, ORDER_STATUS.LOST, ORDER_STATUS.RETURNED].includes(order?.status)) {
                try {
                    await AuthenticatedAxios.patch(`/orders/${id}/status`, {
                        status: ORDER_STATUS.REFUNDED,
                        comment: `Refunded via bKash: ${reason || "Customer request"}`,
                    });
                } catch {
                    // Refund succeeded; admin can still transition manually if disallowed
                }
            }
            await refreshOrder();
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, err?.response?.data?.message || "Failed to refund bKash payment");
        },
    });

    const handlePayNow = async () => {
        setIsPaying(true);
        try {
            const paymentUrl = await createPayment(order, user?.id);
            if (paymentUrl) {
                window.location.assign(paymentUrl);
            } else {
                toastify(TOAST_TYPE.ERROR, "Unable to obtain bKash payment URL.");
            }
        } catch {
            // Toast handled by createPayment
        } finally {
            setIsPaying(false);
        }
    };

    const handleContactSupport = async () => {
        setIsSupportLoading(true);
        try {
            const response = await AuthenticatedAxios.get("/users/support");
            const supportAgent = response.data?.data;
            if (supportAgent?.id) {
                navigate(`/chats?receiverId=${encodeURIComponent(supportAgent.id)}`, {
                    state: {receiver: supportAgent},
                });
            } else {
                navigate("/chats");
            }
        } catch {
            navigate("/chats");
        } finally {
            setIsSupportLoading(false);
        }
    };

    return {
        order,
        paymentSummary,
        isInitialLoading,
        isPageFetching,
        userIsAdmin,
        userIsDelivery,
        isOwner,
        isBkashOrder,
        isPaying,
        isSupportLoading,
        bkashQueryResult,
        cancelMutation,
        statusMutation,
        queryBkashMutation,
        refundMutation,
        handlePayNow,
        handleContactSupport,
    };
};
