import {useState} from "react";
import {useParams} from "react-router-dom";
import {
    CheckCircle2,
    Truck,
    Home,
    Clock,
    AlertCircle,
    CreditCard,
    MessageCircle,
    RotateCcw,
    UserCheck,
} from "lucide-react";

import {Button} from "@/components/ui/button";
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card";
import {Label} from "@/components/ui/label";
import {Separator} from "@/components/ui/separator";
import {Skeleton} from "@/components/ui/skeleton";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
    getValidAdminOrderTransitions,
    ORDER_STATUS,
    ORDER_STATUS_VARIANT,
} from "@/constants/order.constants";
import {BackButton} from "@/components/common/BackButton";
import StatusBadge from "@/components/common/StatusBadge";
import {UserAvatar} from "@/components/common/UserAvatar";
import {getTimeAgo} from "@/utils/DateUtils";
import {cn} from "@/lib/utils";
import {text, num, price, img, alt, str} from "@/utils/DisplayUtils";
import {useOrderDetails} from "./hooks/useOrderDetails";
import {useOrderTracking} from "./hooks/useOrderTracking";
import LiveDeliveryMap from "@/components/common/map/LiveDeliveryMap";
import ImageWithSkeleton from "@/components/common/ImageWithSkeleton";
import OrderStatusTimeline from "./components/OrderStatusTimeline";
import OrderAdminPaymentCard from "./components/OrderAdminPaymentCard";
import AssignCourierDialog from "./components/AssignCourierDialog";

const STEPS = [
    {status: ORDER_STATUS.PENDING, label: "Placed", icon: Clock},
    {status: ORDER_STATUS.ACCEPTED, label: "Approved", icon: CheckCircle2},
    {status: ORDER_STATUS.SHIPPED, label: "Shipped", icon: Truck},
    {status: ORDER_STATUS.DELIVERED, label: "Delivered", icon: Home},
];

const EXCEPTION_STATUSES = [
    ORDER_STATUS.CANCELLED,
    ORDER_STATUS.REJECTED,
    ORDER_STATUS.LOST,
    ORDER_STATUS.RETURNED,
    ORDER_STATUS.REFUNDED,
];

const getAdminActionButtonProps = (tone) => {
    switch (tone) {
        case "primary":
            return {
                variant: "default",
                className: "h-9 px-3.5 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white",
            };
        case "emerald":
            return {
                variant: "default",
                className: "h-9 px-3.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white",
            };
        case "danger":
            return {
                variant: "outline",
                className: "h-9 px-3.5 rounded-lg text-xs font-medium border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700",
            };
        default:
            return {
                variant: "outline",
                className: "h-9 px-3.5 rounded-lg text-xs font-medium border-slate-200 text-slate-700 hover:bg-slate-50",
            };
    }
};

export default function OrderDetails() {
    const {id} = useParams();
    const {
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
    } = useOrderDetails(id);

    const [courierDialogMode, setCourierDialogMode] = useState(null);

    const {
        courierLocation,
        myPosition,
        isLocating,
        isRealtimeConnected,
        isSharingGps,
        isSimulating,
        isSendingLocation,
        locationError,
        requestMyPosition,
        toggleGps,
        toggleSimulate,
    } = useOrderTracking({order, userIsDelivery});

    const getCurrentStep = () => {
        if (!order?.status) return 0;
        const index = STEPS.findIndex((s) => s.status === order.status);
        if (index === -1) {
            return order.status === ORDER_STATUS.COMPLETED ? 3 : 0;
        }
        return index;
    };

    const currentStep = getCurrentStep();
    const isExceptionStatus = EXCEPTION_STATUSES.includes(order?.status);
    const adminTransitions = userIsAdmin ? getValidAdminOrderTransitions(order) : [];
    const adminNeedsCourier = userIsAdmin && order?.status === ORDER_STATUS.ACCEPTED && !order?.deliveryManId;
    const isAdminMutating = statusMutation.isPending || assignDeliveryManMutation.isPending;
    const canCustomerCancel = isOwner && !userIsAdmin && order?.status === ORDER_STATUS.PENDING;
    const canCustomerPay =
        isOwner &&
        isBkashOrder &&
        !order?.paid &&
        [ORDER_STATUS.PENDING, ORDER_STATUS.ACCEPTED].includes(order?.status);

    if (isInitialLoading && !order?.id) {
        return (
            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 pt-3 pb-8 md:pt-4 md:pb-8 space-y-6">
                <BackButton url="/orders" label="Back to Orders"/>
                <Card className="border border-slate-200 shadow-sm rounded-xl bg-white p-6 space-y-6">
                    <div className="flex justify-between items-center">
                        <div className="space-y-2">
                            <Skeleton className="h-7 w-64"/>
                            <Skeleton className="h-3.5 w-32"/>
                        </div>
                        <Skeleton className="h-7 w-28 rounded-lg"/>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-2">
                        {Array.from({length: 4}).map((_, idx) => (
                            <Skeleton key={idx} className="h-14 rounded-lg"/>
                        ))}
                    </div>
                </Card>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <Card className="lg:col-span-8 border border-slate-200 rounded-xl bg-white p-6 space-y-4">
                        <Skeleton className="h-6 w-40"/>
                        <Skeleton className="h-20 w-full rounded-lg"/>
                        <Skeleton className="h-20 w-full rounded-lg"/>
                    </Card>
                    <Card className="lg:col-span-4 border border-slate-200 rounded-xl bg-white p-6 space-y-4">
                        <Skeleton className="h-6 w-36"/>
                        <Skeleton className="h-44 w-full rounded-lg"/>
                    </Card>
                </div>
            </div>
        );
    }

    if (!isInitialLoading && (isError || !order?.id)) {
        return (
            <div className="bg-slate-50 min-h-screen">
                <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-8 md:pt-4 md:pb-8 space-y-4">
                    <BackButton url="/orders" label="Back to Orders"/>
                    <Card className="border border-slate-200 shadow-sm rounded-xl bg-white p-8 text-center space-y-3">
                        <div className="w-12 h-12 mx-auto rounded-lg bg-red-50 text-red-500 flex items-center justify-center">
                            <AlertCircle className="w-6 h-6"/>
                        </div>
                        <h2 className="text-lg font-semibold text-slate-900">Unable to load order</h2>
                        <p className="text-sm text-slate-500">
                            The order could not be retrieved or you do not have permission to view it.
                        </p>
                    </Card>
                </div>
            </div>
        );
    }

    return (
        <div className={cn("w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 pt-3 pb-8 md:pt-4 md:pb-8 transition-opacity", isPageFetching && !isInitialLoading && "opacity-75")}>
            <BackButton url="/orders" label="Back to Orders"/>

                <div className="mt-3 space-y-6">
                    {/* Status Dashboard */}
                    <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                        <div className="border-b border-slate-200 bg-white px-6 py-5">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div>
                                    <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight break-all">
                                        Order #{id}
                                    </h1>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Placed {getTimeAgo(order?.createdAt)}
                                    </p>
                                </div>
                                <StatusBadge
                                    variant={ORDER_STATUS_VARIANT[order?.status] || "slate"}
                                    className="px-3 py-1 text-xs font-semibold w-fit"
                                >
                                    {text(order?.status, "Unknown")}
                                </StatusBadge>
                            </div>
                        </div>

                        {userIsAdmin && (adminTransitions.length > 0 || adminNeedsCourier) && (
                            <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
                                <span className="text-xs font-medium text-slate-600">
                                    Order Management
                                </span>
                                <div className="flex flex-wrap items-center gap-2">
                                    {adminNeedsCourier && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isAdminMutating}
                                            onClick={() => setCourierDialogMode("assign")}
                                            {...getAdminActionButtonProps("primary")}
                                        >
                                            <UserCheck className="h-3.5 w-3.5 mr-1.5"/>
                                            Assign Courier
                                        </Button>
                                    )}
                                    {adminTransitions.map((action) => {
                                        const buttonProps = getAdminActionButtonProps(action.tone);
                                        const label = action.detailLabel || action.label;

                                        if (action.confirmDescription) {
                                            return (
                                                <AlertDialog key={action.status}>
                                                    <AlertDialogTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            disabled={isAdminMutating}
                                                            {...buttonProps}
                                                        >
                                                            {label}
                                                        </Button>
                                                    </AlertDialogTrigger>
                                                    <AlertDialogContent>
                                                        <AlertDialogHeader>
                                                            <AlertDialogTitle>
                                                                {action.confirmTitle || `${label}?`}
                                                            </AlertDialogTitle>
                                                            <AlertDialogDescription>
                                                                {action.confirmDescription}
                                                            </AlertDialogDescription>
                                                        </AlertDialogHeader>
                                                        <AlertDialogFooter>
                                                            <AlertDialogCancel>Keep Order</AlertDialogCancel>
                                                            <AlertDialogAction
                                                                className={cn(
                                                                    action.tone === "danger"
                                                                        ? "bg-red-600 hover:bg-red-700 text-white"
                                                                        : "bg-blue-600 hover:bg-blue-700 text-white"
                                                                )}
                                                                onClick={() => statusMutation.mutate({status: action.status})}
                                                            >
                                                                {label}
                                                            </AlertDialogAction>
                                                        </AlertDialogFooter>
                                                    </AlertDialogContent>
                                                </AlertDialog>
                                            );
                                        }

                                        const ActionIcon = action.status === ORDER_STATUS.SHIPPED ? Truck : CheckCircle2;
                                        return (
                                            <Button
                                                key={action.status}
                                                type="button"
                                                size="sm"
                                                disabled={isAdminMutating}
                                                onClick={() => statusMutation.mutate({status: action.status})}
                                                {...buttonProps}
                                            >
                                                <ActionIcon className="h-3.5 w-3.5 mr-1.5"/>
                                                {label}
                                            </Button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        <CardContent className="p-6 md:p-8">
                            {isExceptionStatus ? (
                                <div className="flex flex-col items-center justify-center py-4 text-center">
                                    <div className="w-12 h-12 bg-red-50 rounded-lg flex items-center justify-center mb-3">
                                        <AlertCircle className="w-6 h-6 text-red-500"/>
                                    </div>
                                    <h3 className="text-base font-semibold text-slate-900">Order {order?.status}</h3>
                                    <p className="text-sm text-slate-500 mt-1">
                                        This order is currently marked as {str(order?.status).toLowerCase()}. Please contact support if you have any questions.
                                    </p>
                                </div>
                            ) : (
                                <div className="relative">
                                    <div className="absolute top-1/2 left-0 w-full h-0.5 bg-slate-200 -translate-y-1/2 hidden md:block"/>
                                    <div
                                        className="absolute top-1/2 left-0 h-0.5 bg-blue-600 -translate-y-1/2 transition-all duration-500 hidden md:block"
                                        style={{width: `${(currentStep / (STEPS.length - 1)) * 100}%`}}
                                    />

                                    <div className="relative flex flex-col md:flex-row justify-between gap-6 md:gap-4">
                                        {STEPS.map((step, index) => {
                                            const Icon = step.icon;
                                            const isActive = index <= currentStep;
                                            const isCurrent = index === currentStep;

                                            return (
                                                <div key={step.label} className="flex md:flex-col items-center gap-3 z-10">
                                                    <div className={cn(
                                                        "w-10 h-10 rounded-full flex items-center justify-center transition-colors border-2",
                                                        isActive
                                                            ? "bg-blue-600 border-white text-white shadow-sm"
                                                            : "bg-white border-slate-200 text-slate-400"
                                                    )}>
                                                        <Icon className="w-4 h-4"/>
                                                    </div>
                                                    <div className="text-left md:text-center">
                                                        <p className={cn(
                                                            "font-medium text-xs",
                                                            isActive ? "text-slate-900" : "text-slate-400"
                                                        )}>
                                                            {step.label}
                                                        </p>
                                                        {isCurrent && (
                                                            <p className="text-[11px] font-medium text-blue-600 mt-0.5">
                                                                Current
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            <Separator className="my-6 opacity-60"/>

                            <div className="grid md:grid-cols-3 gap-6">
                                <div>
                                    <p className="text-xs text-slate-500">Delivery Window</p>
                                    <p className="text-base font-medium text-slate-900 mt-0.5">
                                        {order?.status === ORDER_STATUS.DELIVERED || order?.status === ORDER_STATUS.COMPLETED
                                            ? "Delivered"
                                            : isExceptionStatus
                                                ? text(order?.status)
                                                : "3-5 Business Days"}
                                    </p>
                                    <p className="text-xs text-slate-500">From store confirmation</p>
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500">Shipping Method</p>
                                    <p className="text-base font-medium text-slate-900 mt-0.5">Standard Courier</p>
                                    <p className="text-xs text-slate-500">Doorstep Delivery</p>
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500">Total Amount</p>
                                    <p className="text-2xl font-semibold text-slate-900 mt-0.5">
                                        {price(order?.totalPrice)}
                                    </p>
                                    <p className="text-xs text-slate-500">{text(order?.paymentMethod)}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="grid gap-6 lg:grid-cols-12">
                        {/* Details, Live Tracking Map & Timeline */}
                        <div className="lg:col-span-8 min-w-0 space-y-6">
                            <LiveDeliveryMap
                                order={order}
                                courierLocation={courierLocation}
                                myPosition={myPosition}
                                isLocating={isLocating}
                                userIsDelivery={userIsDelivery}
                                isRealtimeConnected={isRealtimeConnected}
                                isSharingGps={isSharingGps}
                                isSimulating={isSimulating}
                                isSendingLocation={isSendingLocation}
                                locationError={locationError}
                                onRequestMyPosition={requestMyPosition}
                                onToggleGps={toggleGps}
                                onToggleSimulate={toggleSimulate}
                            />

                            <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                                <CardHeader className="bg-white border-b border-slate-200 px-6 py-4">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5">
                                            <Truck className="h-4 w-4 text-slate-500"/>
                                            <div>
                                                <CardTitle className="text-base font-semibold text-slate-900">
                                                    Delivery Information
                                                </CardTitle>
                                                <CardDescription className="text-xs text-slate-500 mt-0.5">
                                                    Where the order is being delivered
                                                </CardDescription>
                                            </div>
                                        </div>

                                        {userIsAdmin && ((Boolean(order?.deliveryManId) && [ORDER_STATUS.ACCEPTED, ORDER_STATUS.SHIPPED].includes(order?.status)) || order?.status === ORDER_STATUS.SHIPPED) && (
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    disabled={isAdminMutating}
                                                    onClick={() => setCourierDialogMode("assign")}
                                                    className="h-9 px-3.5 text-xs font-medium border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg"
                                                >
                                                    <UserCheck className="h-3.5 w-3.5 mr-1.5"/>
                                                    {order?.deliveryManId ? "Reassign Courier" : "Assign Courier"}
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6">
                                    <div className="grid md:grid-cols-2 gap-5">
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-medium text-slate-500">
                                                Recipient Name
                                            </Label>
                                            <div className="bg-slate-50 px-3.5 py-2.5 rounded-lg border border-slate-200 text-slate-900 text-sm break-words">
                                                {text(order?.name, order?.userName)}
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-medium text-slate-500">
                                                Phone Number
                                            </Label>
                                            <div className="bg-slate-50 px-3.5 py-2.5 rounded-lg border border-slate-200 text-slate-900 text-sm break-words">
                                                {text(order?.phone)}
                                            </div>
                                        </div>

                                        <div className="space-y-1.5 md:col-span-2">
                                            <Label className="text-xs font-medium text-slate-500">
                                                Assigned Courier
                                            </Label>
                                            <div className="bg-slate-50 px-3.5 py-2.5 rounded-lg border border-slate-200 text-slate-900 text-sm flex items-center justify-between gap-3">
                                                {order?.deliveryManName ? (
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <UserAvatar
                                                            name={order.deliveryManName}
                                                            image={order.deliveryManImage}
                                                            size="sm"
                                                        />
                                                        <span className="truncate font-medium text-slate-900">
                                                            {order.deliveryManName}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-500">Not assigned yet</span>
                                                )}
                                                {order?.deliveryManId &&
                                                    [ORDER_STATUS.ACCEPTED, ORDER_STATUS.SHIPPED].includes(order?.status) &&
                                                    (isOwner || (userIsDelivery && isAssignedDelivery)) && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={isDeliveryChatLoading}
                                                        onClick={handleOpenDeliveryChat}
                                                        className="h-7 px-2.5 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                                    >
                                                        <MessageCircle className="h-3.5 w-3.5 mr-1.5"/>
                                                        {isDeliveryChatLoading
                                                            ? "Opening..."
                                                            : userIsDelivery
                                                                ? "Chat with Customer"
                                                                : "Chat with Delivery"}
                                                    </Button>
                                                )}
                                            </div>
                                        </div>

                                        <div className="space-y-1.5 md:col-span-2">
                                            <Label className="text-xs font-medium text-slate-500">
                                                Shipping Address
                                            </Label>
                                            <div className="bg-slate-50 px-3.5 py-2.5 rounded-lg border border-slate-200 text-slate-900 text-sm break-words">
                                                {text(order?.address)}
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                                <CardHeader className="bg-white border-b border-slate-200 px-6 py-4">
                                    <CardTitle className="text-base font-semibold text-slate-900">
                                        Order Items
                                    </CardTitle>
                                    <CardDescription className="text-xs text-slate-500 mt-0.5">
                                        Detailed list of products in this order
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="p-6">
                                    <div className="space-y-3">
                                        {order?.items?.map((item) => (
                                            <div key={item.id}
                                                 className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                                                <ImageWithSkeleton
                                                    src={img(item.productImage)}
                                                    alt={alt(item.productName)}
                                                    width={160}
                                                    containerClassName="w-16 h-16 rounded-lg flex-shrink-0 bg-white border border-slate-200"
                                                    className="w-full h-full object-cover"
                                                />
                                                <div className="flex-1 min-w-0">
                                                    <h4 className="text-sm font-medium text-slate-900 truncate">{item.productName}</h4>
                                                    <p className="text-xs text-slate-500 mt-0.5">
                                                        Quantity: {item.quantity}
                                                    </p>
                                                </div>
                                                <div className="sm:text-right shrink-0">
                                                    <p className="text-base font-semibold text-slate-900">
                                                        {price(num(item.productPrice) * num(item.quantity))}
                                                    </p>
                                                    <p className="text-xs text-slate-500 mt-0.5">
                                                        {price(item.productPrice)} each
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>

                            <OrderStatusTimeline statusHistories={order?.statusHistories}/>
                        </div>

                        {/* Summary Sidebar */}
                        <div className="lg:col-span-4 min-w-0 space-y-6">
                            <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white lg:sticky lg:top-20">
                                <CardHeader className="bg-white border-b border-slate-200 px-6 py-4">
                                    <CardTitle className="text-base font-semibold text-slate-900">
                                        Payment Summary
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-6 space-y-5">
                                    <div className="space-y-3">
                                        <div className="flex justify-between items-center text-sm">
                                            <span className="text-slate-500">Subtotal</span>
                                            <span className="text-slate-900 font-medium">{price(order?.totalPrice)}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-sm text-emerald-700">
                                            <span>Shipping</span>
                                            <span className="font-medium">Free</span>
                                        </div>
                                        <Separator className="opacity-60"/>
                                        <div className="flex justify-between items-center pt-1">
                                            <span className="text-sm font-medium text-slate-900">Total Price</span>
                                            <span className="text-xl font-semibold text-slate-900">
                                                {price(order?.totalPrice)}
                                            </span>
                                        </div>
                                    </div>

                                    <div className={cn(
                                        "p-4 rounded-lg flex flex-col gap-2.5 border",
                                        order?.paid ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200"
                                    )}>
                                        <div className="flex items-center justify-between">
                                            <p className="text-xs font-medium text-slate-600">
                                                Payment Status
                                            </p>
                                            <StatusBadge variant={order?.paid ? "emeraldDark" : "amber"}>
                                                {order?.paid ? "Paid" : "Unpaid"}
                                            </StatusBadge>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className={cn(
                                                "p-1.5 rounded-md text-white",
                                                order?.paid ? "bg-emerald-600" : "bg-amber-600"
                                            )}>
                                                {order?.paid ? <CheckCircle2 className="h-4 w-4"/> : <Clock className="h-4 w-4"/>}
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium text-slate-900">{text(order?.paymentMethod)}</p>
                                                <p className="text-xs text-slate-500">
                                                    {order?.paid ? "Transaction verified" : "Pending payment confirmation"}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {(canCustomerPay || canCustomerCancel) && (
                                        <div className="space-y-2.5">
                                            {canCustomerPay && (
                                                <Button
                                                    type="button"
                                                    onClick={handlePayNow}
                                                    disabled={isPaying}
                                                    className="w-full h-10 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg"
                                                >
                                                    <CreditCard className="h-4 w-4 mr-2"/>
                                                    {isPaying ? "Initiating Payment..." : "Pay Now with bKash"}
                                                </Button>
                                            )}

                                            {canCustomerCancel && (
                                                <AlertDialog>
                                                    <AlertDialogTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            disabled={cancelMutation.isPending}
                                                            className="w-full h-10 border-red-200 text-red-600 hover:bg-red-50 text-sm font-medium rounded-lg"
                                                        >
                                                            Cancel Order
                                                        </Button>
                                                    </AlertDialogTrigger>
                                                    <AlertDialogContent>
                                                        <AlertDialogHeader>
                                                            <AlertDialogTitle>Cancel this order?</AlertDialogTitle>
                                                            <AlertDialogDescription>
                                                                Reserved items will be returned to store inventory. This cannot be undone.
                                                            </AlertDialogDescription>
                                                        </AlertDialogHeader>
                                                        <AlertDialogFooter>
                                                            <AlertDialogCancel>Keep Order</AlertDialogCancel>
                                                            <AlertDialogAction
                                                                className="bg-red-600 hover:bg-red-700"
                                                                onClick={() => cancelMutation.mutate()}
                                                            >
                                                                Cancel Order
                                                            </AlertDialogAction>
                                                        </AlertDialogFooter>
                                                    </AlertDialogContent>
                                                </AlertDialog>
                                            )}
                                        </div>
                                    )}

                                    {userIsDelivery &&
                                        order?.status === ORDER_STATUS.SHIPPED &&
                                        isAssignedDelivery && (
                                        <div className="space-y-2.5">
                                            <Button
                                                type="button"
                                                disabled={statusMutation.isPending}
                                                onClick={() => statusMutation.mutate({status: ORDER_STATUS.DELIVERED})}
                                                className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg"
                                            >
                                                <CheckCircle2 className="h-4 w-4 mr-2"/>
                                                Mark Delivered
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                disabled={statusMutation.isPending}
                                                onClick={() => statusMutation.mutate({status: ORDER_STATUS.RETURNED})}
                                                className="w-full h-10 border-orange-200 text-orange-700 hover:bg-orange-50 text-sm font-medium rounded-lg"
                                            >
                                                <RotateCcw className="h-4 w-4 mr-2"/>
                                                Mark Returned
                                            </Button>
                                        </div>
                                    )}

                                    {userIsAdmin && isBkashOrder && (
                                        <OrderAdminPaymentCard
                                            orderStatus={order?.status}
                                            paymentSummary={paymentSummary}
                                            bkashQueryResult={bkashQueryResult}
                                            queryBkashMutation={queryBkashMutation}
                                            refundMutation={refundMutation}
                                        />
                                    )}

                                    {isOwner && !userIsAdmin && !userIsDelivery && (
                                        <div className="pt-2 text-center border-t border-slate-100">
                                            <p className="text-xs text-slate-500">
                                                Need help with your order?
                                            </p>
                                            <Button
                                                type="button"
                                                variant="link"
                                                disabled={isSupportLoading}
                                                onClick={handleContactSupport}
                                                className="text-blue-600 font-medium text-sm mt-0.5"
                                            >
                                                <MessageCircle className="h-4 w-4 mr-1.5"/>
                                                {isSupportLoading ? "Opening Chat..." : "Message Aspire Care"}
                                            </Button>
                                        </div>
                                    )}

                                    {userIsAdmin && order?.userId && !isOwner && (
                                        <div className="pt-3 border-t border-slate-100 space-y-2">
                                            <p className="text-xs text-slate-500">
                                                Customer: <strong className="text-slate-800">{text(order?.userName, order?.name)}</strong>
                                            </p>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                disabled={isSupportLoading}
                                                onClick={handleContactCustomer}
                                                className="w-full h-10 border-blue-200 text-blue-700 hover:bg-blue-50 text-sm font-medium rounded-lg"
                                            >
                                                <MessageCircle className="h-4 w-4 mr-2"/>
                                                {isSupportLoading ? "Opening Support Ticket..." : "Contact Customer"}
                                            </Button>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </div>

                {userIsAdmin && (
                    <AssignCourierDialog
                        open={Boolean(courierDialogMode)}
                        onOpenChange={(open) => {
                            if (!open) setCourierDialogMode(null);
                        }}
                        order={order}
                        mode={courierDialogMode || "assign"}
                        isSubmitting={statusMutation.isPending || assignDeliveryManMutation.isPending}
                        onConfirm={async ({deliveryManId, comment}) => {
                            try {
                                if (courierDialogMode === "ship") {
                                    await statusMutation.mutateAsync({
                                        status: ORDER_STATUS.SHIPPED,
                                        deliveryManId,
                                        comment,
                                    });
                                } else {
                                    await assignDeliveryManMutation.mutateAsync({deliveryManId, comment});
                                }
                                setCourierDialogMode(null);
                            } catch {
                                // Error toast handled by mutation onError
                            }
                        }}
                    />
                )}
            </div>
    );
}
