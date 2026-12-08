export const PAYMENT_METHOD = Object.freeze({
    CASH_ON_DELIVERY: "Cash On Delivery",
    BKASH: "Bkash"
});

export const ORDER_STATUS = Object.freeze({
    PENDING: "Pending",
    ACCEPTED: "Accepted",
    CANCELLED: "Cancelled",
    REJECTED: "Rejected",
    SHIPPED: "Shipped",
    DELIVERED: "Delivered",
    COMPLETED: "Completed",
    LOST: "Lost",
    RETURNED: "Returned",
    REFUNDED: "Refunded"
});

export const ORDER_STATUS_VARIANT = Object.freeze({
    [ORDER_STATUS.PENDING]: "amber",
    [ORDER_STATUS.ACCEPTED]: "emerald",
    [ORDER_STATUS.REJECTED]: "red",
    [ORDER_STATUS.CANCELLED]: "slateDark",
    [ORDER_STATUS.SHIPPED]: "indigo",
    [ORDER_STATUS.DELIVERED]: "emeraldDark",
    [ORDER_STATUS.LOST]: "orange",
    [ORDER_STATUS.RETURNED]: "orange",
    [ORDER_STATUS.REFUNDED]: "slate",
    [ORDER_STATUS.COMPLETED]: "blue",
});

/**
 * Valid admin order transitions mirroring server OrderStatus.canTransitionTo(),
 * trimmed to admin-applicable, payment-valid actions per order state.
 */
export const ADMIN_ORDER_TRANSITIONS = Object.freeze({
    [ORDER_STATUS.PENDING]: [
        {
            status: ORDER_STATUS.ACCEPTED,
            label: "Accept",
            detailLabel: "Accept Order",
            menuClassName: "text-emerald-600 focus:text-emerald-600",
            tone: "primary",
        },
        {
            status: ORDER_STATUS.REJECTED,
            label: "Reject",
            detailLabel: "Reject Order",
            menuClassName: "text-red-600 focus:text-red-600",
            tone: "danger",
            confirmTitle: "Reject this order?",
            confirmDescription: "The customer will be notified and reserved inventory will be restored. Rejected orders cannot be reopened.",
        },
    ],
    [ORDER_STATUS.ACCEPTED]: [
        {
            status: ORDER_STATUS.SHIPPED,
            label: "Mark Shipped",
            detailLabel: "Mark Shipped",
            menuClassName: "text-indigo-600 focus:text-indigo-600",
            tone: "primary",
            requiresAssignedCourier: true,
        },
        {
            status: ORDER_STATUS.REJECTED,
            label: "Reject",
            detailLabel: "Reject Order",
            menuClassName: "text-red-600 focus:text-red-600",
            tone: "danger",
            confirmTitle: "Reject this accepted order?",
            confirmDescription: "Allocated items will be returned to inventory and this order cannot be reopened.",
        },
    ],
    [ORDER_STATUS.SHIPPED]: [
        {
            status: ORDER_STATUS.DELIVERED,
            label: "Mark Delivered",
            detailLabel: "Mark Delivered",
            menuClassName: "text-emerald-600 focus:text-emerald-600",
            tone: "emerald",
        },
        {
            status: ORDER_STATUS.LOST,
            label: "Mark Lost",
            detailLabel: "Mark Lost",
            menuClassName: "text-orange-600 focus:text-orange-600",
            tone: "outline",
            confirmTitle: "Mark shipment as lost?",
            confirmDescription: "Delivery chat will be closed and the customer will be notified of the lost shipment.",
        },
        {
            status: ORDER_STATUS.RETURNED,
            label: "Mark Returned",
            detailLabel: "Mark Returned",
            menuClassName: "text-red-600 focus:text-red-600",
            tone: "danger",
            confirmTitle: "Mark order as returned?",
            confirmDescription: "Order items will be returned to inventory and delivery chat will be closed.",
        },
    ],
    [ORDER_STATUS.DELIVERED]: [
        {
            status: ORDER_STATUS.COMPLETED,
            label: "Complete",
            detailLabel: "Complete Order",
            menuClassName: "text-blue-600 focus:text-blue-600",
            tone: "primary",
        },
    ],
    [ORDER_STATUS.LOST]: [
        {
            status: ORDER_STATUS.REFUNDED,
            label: "Mark Refunded",
            detailLabel: "Mark Refunded",
            menuClassName: "text-amber-600 focus:text-amber-600",
            tone: "outline",
            requiresPaid: true,
            confirmTitle: "Mark order as refunded?",
            confirmDescription: "This updates the lost paid order status to Refunded.",
        },
    ],
    [ORDER_STATUS.RETURNED]: [
        {
            status: ORDER_STATUS.REFUNDED,
            label: "Mark Refunded",
            detailLabel: "Mark Refunded",
            menuClassName: "text-amber-600 focus:text-amber-600",
            tone: "outline",
            requiresPaid: true,
            confirmTitle: "Mark order as refunded?",
            confirmDescription: "This updates the returned paid order status to Refunded.",
        },
    ],
});

/**
 * Return only the admin status transitions valid for the given order's status and payment state.
 */
export const getValidAdminOrderTransitions = (order) => {
    if (!order?.status) return [];
    const transitions = ADMIN_ORDER_TRANSITIONS[order.status] || [];
    return transitions.filter((action) => {
        if (action.requiresPaid && !order.paid) return false;
        if (action.requiresAssignedCourier && !order.deliveryManId) return false;
        return true;
    });
};
