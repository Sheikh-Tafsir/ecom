import {useEffect, useRef, useState} from "react";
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
import {extractApiErrorMessage} from "@/utils/ErrorUtils";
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
    const [isDeliveryChatLoading, setIsDeliveryChatLoading] = useState(false);
    const isSupportLoadingRef = useRef(false);
    const isDeliveryChatLoadingRef = useRef(false);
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
    const isAssignedDelivery = Boolean(user?.id && order?.deliveryManId && String(user.id) === String(order.deliveryManId));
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
            queryClient.invalidateQueries({queryKey: queryKeys.chats.all}),
        ]);
    };

    const cancelMutation = useMutation({
        mutationFn: () => AuthenticatedAxios.patch(`/orders/${id}/cancel`),
        onSuccess: async () => {
            toastify(TOAST_TYPE.SUCCESS, "Order cancelled");
            await refreshOrder();
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, extractApiErrorMessage(err, "Failed to cancel order"));
        },
    });

    const statusMutation = useMutation({
        mutationFn: ({status, comment, deliveryManId}) =>
            AuthenticatedAxios.patch(`/orders/${id}/status`, {
                status,
                comment,
                ...(deliveryManId ? {deliveryManId} : {}),
            }),
        onSuccess: async (_res, {status}) => {
            toastify(TOAST_TYPE.SUCCESS, `Order updated to ${status}`);
            await refreshOrder();
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, extractApiErrorMessage(err, "Failed to update order status"));
        },
    });

    const assignDeliveryManMutation = useMutation({
        mutationFn: ({deliveryManId, comment}) =>
            AuthenticatedAxios.put(`/orders/${id}/delivery-man`, {deliveryManId, comment}),
        onSuccess: async () => {
            toastify(TOAST_TYPE.SUCCESS, "Courier assigned and delivery chat updated");
            await refreshOrder();
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, extractApiErrorMessage(err, "Failed to assign delivery partner"));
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
            toastify(TOAST_TYPE.ERROR, extractApiErrorMessage(err, "Failed to query bKash payment"));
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
        onSuccess: async (data, reason) => {
            if (data?.statusCode && data.statusCode !== "0000") {
                toastify(TOAST_TYPE.ERROR, data.statusMessage || "bKash refund failed");
                return;
            }
            toastify(TOAST_TYPE.SUCCESS, "bKash refund submitted");
            if ([ORDER_STATUS.ACCEPTED, ORDER_STATUS.LOST, ORDER_STATUS.RETURNED].includes(order?.status)) {
                try {
                    await AuthenticatedAxios.patch(`/orders/${id}/status`, {
                        status: ORDER_STATUS.REFUNDED,
                        comment: `Refunded via bKash: ${reason || "Customer request"}`,
                    });
                } catch (statusErr) {
                    toastify(
                        TOAST_TYPE.WARNING,
                        extractApiErrorMessage(statusErr, "bKash refunded, but failed to update order status automatically.")
                    );
                }
            }
            await refreshOrder();
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, extractApiErrorMessage(err, "Failed to refund bKash payment"));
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

    const openOrderSupportChat = async (payload, fallbackErrorMessage) => {
        if (isSupportLoading || isSupportLoadingRef.current) return Promise.resolve();
        isSupportLoadingRef.current = true;
        setIsSupportLoading(true);
        try {
            const response = await AuthenticatedAxios.post("/chats/support", payload);
            const chat = response.data?.data;
            await Promise.all([
                queryClient.invalidateQueries({queryKey: queryKeys.chats.all}),
                queryClient.invalidateQueries({queryKey: ["chats", "support-inbox"]}),
                ...(chat?.id
                    ? [queryClient.invalidateQueries({queryKey: queryKeys.chats.selected(chat.id)})]
                    : []),
            ]);
            if (chat?.id) {
                navigate(`/chats/${chat.id}`);
            } else {
                navigate("/chats");
            }
        } catch (err) {
            toastify(TOAST_TYPE.ERROR, extractApiErrorMessage(err, fallbackErrorMessage));
        } finally {
            isSupportLoadingRef.current = false;
            setIsSupportLoading(false);
        }
    };

    const handleContactSupport = () =>
        openOrderSupportChat(id ? {orderId: id} : {}, "Failed to open support chat");

    const handleContactCustomer = () => {
        if (!id || !order?.userId) return Promise.resolve();
        return openOrderSupportChat(
            {orderId: id, customerId: order.userId},
            "Failed to open customer support chat"
        );
    };

    const handleOpenDeliveryChat = async () => {
        if (!id || isDeliveryChatLoading || isDeliveryChatLoadingRef.current) return;
        isDeliveryChatLoadingRef.current = true;
        setIsDeliveryChatLoading(true);
        try {
            const response = await AuthenticatedAxios.post(`/chats/delivery/order/${id}`);
            const chat = response.data?.data;
            await Promise.all([
                queryClient.invalidateQueries({queryKey: queryKeys.chats.all}),
                ...(chat?.id
                    ? [queryClient.invalidateQueries({queryKey: queryKeys.chats.selected(chat.id)})]
                    : []),
            ]);
            if (chat?.id) {
                navigate(`/chats/${chat.id}`);
            } else {
                navigate("/chats");
            }
        } catch (err) {
            toastify(TOAST_TYPE.ERROR, extractApiErrorMessage(err, "Failed to open delivery chat"));
        } finally {
            isDeliveryChatLoadingRef.current = false;
            setIsDeliveryChatLoading(false);
        }
    };

    return {
        order,
        paymentSummary,
        isInitialLoading,
        isPageFetching,
        isError,
        userIsAdmin,
        userIsDelivery,
        isOwner,
        isAssignedDelivery,
        isBkashOrder,
        isPaying,
        isSupportLoading,
        isDeliveryChatLoading,
        bkashQueryResult,
        cancelMutation,
        statusMutation,
        assignDeliveryManMutation,
        queryBkashMutation,
        refundMutation,
        handlePayNow,
        handleContactSupport,
        handleContactCustomer,
        handleOpenDeliveryChat,
    };
};
