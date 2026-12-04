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
} from "lucide-react";

import {Button} from "@/components/ui/button";
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card";
import {Label} from "@/components/ui/label";
import {Separator} from "@/components/ui/separator";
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
import PageLoadingOverlay from "@/components/common/pageLoadingOverlay/PageLoadingOverlay";
import {ORDER_STATUS} from "@/constants/order.constants";
import {BackButton} from "@/components/common/BackButton";
import {getTimeAgo} from "@/utils/DateUtils";
import {cn} from "@/lib/utils";
import {text, num, price, img, alt, str} from "@/utils/DisplayUtils";
import {useOrderDetails} from "./hooks/useOrderDetails";
import OrderStatusTimeline from "./components/OrderStatusTimeline";
import OrderAdminPaymentCard from "./components/OrderAdminPaymentCard";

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

export default function OrderDetails() {
    const {id} = useParams();
    const {
        order,
        paymentSummary,
        isPageLoading,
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
    } = useOrderDetails(id);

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
    const canCustomerCancel = isOwner && !userIsAdmin && order?.status === ORDER_STATUS.PENDING;
    const canCustomerPay =
        isOwner &&
        isBkashOrder &&
        !order?.paid &&
        [ORDER_STATUS.PENDING, ORDER_STATUS.ACCEPTED].includes(order?.status);

    return (
        <>
            {isPageLoading && <PageLoadingOverlay/>}

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
                <BackButton url="/orders"/>

                <div className="max-w-5xl mx-auto mt-6 space-y-8">
                    {/* Status Dashboard */}
                    <Card className="border-none shadow-lg shadow-slate-200/50 overflow-hidden bg-white">
                        <div className="bg-blue-600 px-8 py-6 text-white">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div>
                                    <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2 break-all">
                                        Order #{id}
                                    </h2>
                                    <p className="text-blue-100 font-medium mt-1">
                                        Placed {getTimeAgo(order?.createdAt)}
                                    </p>
                                </div>
                                <div className="bg-white/20 backdrop-blur-md px-4 py-2 rounded-lg border border-white/20">
                                    <span className="text-sm font-bold uppercase tracking-widest">
                                        Current Status: {order?.status}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <CardContent className="p-8 md:p-12">
                            {isExceptionStatus ? (
                                <div className="flex flex-col items-center justify-center py-6 text-center">
                                    <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mb-4">
                                        <AlertCircle className="w-8 h-8 text-red-500"/>
                                    </div>
                                    <h3 className="text-xl font-bold text-slate-900">Order {order?.status}</h3>
                                    <p className="text-slate-500 mt-2">
                                        This order is currently marked as {str(order?.status).toLowerCase()}.
                                        Please contact support if you have any questions.
                                    </p>
                                </div>
                            ) : (
                                <div className="relative">
                                    <div className="absolute top-1/2 left-0 w-full h-1 bg-slate-100 -translate-y-1/2 hidden md:block"/>
                                    <div
                                        className="absolute top-1/2 left-0 h-1 bg-blue-600 -translate-y-1/2 transition-all duration-1000 hidden md:block"
                                        style={{width: `${(currentStep / (STEPS.length - 1)) * 100}%`}}
                                    />

                                    <div className="relative flex flex-col md:flex-row justify-between gap-8 md:gap-4">
                                        {STEPS.map((step, index) => {
                                            const Icon = step.icon;
                                            const isActive = index <= currentStep;
                                            const isCurrent = index === currentStep;

                                            return (
                                                <div key={step.label} className="flex md:flex-col items-center gap-4 md:gap-3 z-10">
                                                    <div className={cn(
                                                        "w-12 h-12 rounded-full flex items-center justify-center transition-all duration-500 border-4",
                                                        isActive
                                                            ? "bg-blue-600 border-white text-white shadow-lg shadow-blue-200"
                                                            : "bg-white border-slate-100 text-slate-300"
                                                    )}>
                                                        <Icon className={cn("w-5 h-5", isCurrent && "animate-pulse")}/>
                                                    </div>
                                                    <div className="text-left md:text-center">
                                                        <p className={cn(
                                                            "font-bold text-sm uppercase tracking-widest transition-colors duration-500",
                                                            isActive ? "text-slate-900" : "text-slate-400"
                                                        )}>
                                                            {step.label}
                                                        </p>
                                                        {isCurrent && (
                                                            <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mt-1">
                                                                Active
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            <Separator className="my-10 opacity-50"/>

                            <div className="grid md:grid-cols-3 gap-8">
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">
                                        Delivery Window
                                    </p>
                                    <p className="text-lg font-bold text-slate-900">
                                        {order?.status === ORDER_STATUS.DELIVERED || order?.status === ORDER_STATUS.COMPLETED
                                            ? "Delivered"
                                            : isExceptionStatus
                                                ? text(order?.status)
                                                : "3-5 Business Days"}
                                    </p>
                                    <p className="text-xs text-slate-500">From store confirmation</p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">
                                        Shipping Method
                                    </p>
                                    <p className="text-lg font-bold text-slate-900">Standard Courier</p>
                                    <p className="text-xs text-slate-500">Doorstep Delivery</p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">
                                        Total Amount
                                    </p>
                                    <p className="text-3xl font-black text-blue-600 tracking-tighter">
                                        {price(order?.totalPrice)}
                                    </p>
                                    <p className="text-xs text-slate-500">{text(order?.paymentMethod)}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="grid gap-8 lg:grid-cols-5">
                        {/* Details & Timeline */}
                        <div className="lg:col-span-3 min-w-0 space-y-8">
                            <Card className="border-slate-100 shadow-xl shadow-slate-200/50 rounded-lg overflow-hidden bg-white">
                                <CardHeader className="bg-slate-50/50 border-b border-slate-50 p-8">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-blue-600 rounded-lg text-white">
                                            <Truck className="h-5 w-5"/>
                                        </div>
                                        <div>
                                            <CardTitle className="text-xl font-bold text-slate-800 tracking-tight">
                                                Delivery Information
                                            </CardTitle>
                                            <CardDescription className="text-slate-500 font-medium mt-1">
                                                Where we&apos;re delivering your order
                                            </CardDescription>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-8">
                                    <div className="grid md:grid-cols-2 gap-8">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                                                Recipient Name
                                            </Label>
                                            <div className="bg-slate-50 px-4 py-3 rounded-lg border border-slate-100 text-slate-900 font-bold text-sm break-words">
                                                {text(order?.name, order?.userName)}
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                                                Phone Number
                                            </Label>
                                            <div className="bg-slate-50 px-4 py-3 rounded-lg border border-slate-100 text-slate-900 font-bold text-sm break-words">
                                                {text(order?.phone)}
                                            </div>
                                        </div>

                                        <div className="space-y-2 md:col-span-2">
                                            <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                                                Shipping Address
                                            </Label>
                                            <div className="bg-slate-50 px-4 py-3 rounded-lg border border-slate-100 text-slate-900 font-bold text-sm break-words">
                                                {text(order?.address)}
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="border-slate-100 shadow-xl shadow-slate-200/50 rounded-lg overflow-hidden bg-white">
                                <CardHeader className="bg-slate-50/50 border-b border-slate-50 p-8">
                                    <CardTitle className="text-xl font-bold text-slate-800 tracking-tight">
                                        Order Items
                                    </CardTitle>
                                    <CardDescription className="text-slate-500 font-medium mt-1">
                                        Detailed list of products in this order
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="p-8">
                                    <div className="space-y-4">
                                        {order?.items?.map((item) => (
                                            <div key={item.id}
                                                 className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 p-4 rounded-xl bg-slate-50 border border-slate-100 group">
                                                <div className="w-20 h-20 rounded-lg overflow-hidden flex-shrink-0 bg-white border border-slate-200 shadow-sm">
                                                    <img
                                                        src={img(item.productImage)}
                                                        alt={alt(item.productName)}
                                                        className="w-full h-full object-cover transition-transform group-hover:scale-110 duration-500"
                                                    />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <h4 className="text-lg font-bold text-slate-800 truncate">{item.productName}</h4>
                                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                                                        Quantity: {item.quantity}
                                                    </p>
                                                </div>
                                                <div className="sm:text-right shrink-0">
                                                    <p className="text-xl font-black text-slate-900 tracking-tighter">
                                                        {price(num(item.productPrice) * num(item.quantity))}
                                                    </p>
                                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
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
                        <div className="lg:col-span-2 min-w-0 space-y-8">
                            <Card className="border-slate-100 shadow-xl shadow-slate-200/50 rounded-lg overflow-hidden bg-white lg:sticky lg:top-24">
                                <CardHeader className="bg-slate-50/50 border-b border-slate-50 p-8">
                                    <CardTitle className="text-xl font-bold text-slate-800 tracking-tight">
                                        Payment Summary
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-8 space-y-6">
                                    <div className="space-y-4">
                                        <div className="flex justify-between items-center">
                                            <span className="text-slate-500 font-medium">Subtotal</span>
                                            <span className="text-slate-900 font-bold">{price(order?.totalPrice)}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-emerald-600">
                                            <span className="font-medium">Shipping</span>
                                            <span className="font-bold text-[10px] uppercase tracking-widest">Free</span>
                                        </div>
                                        <Separator className="opacity-50"/>
                                        <div className="flex justify-between items-center pt-2">
                                            <span className="text-lg font-bold text-slate-900">Total Price</span>
                                            <span className="text-3xl font-black text-blue-600 tracking-tighter">
                                                {price(order?.totalPrice)}
                                            </span>
                                        </div>
                                    </div>

                                    <div className={cn(
                                        "p-6 rounded-2xl flex flex-col gap-3",
                                        order?.paid ? "bg-emerald-50 border border-emerald-100" : "bg-amber-50 border border-amber-100"
                                    )}>
                                        <div className="flex items-center justify-between">
                                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                                                Payment Status
                                            </p>
                                            <span className={cn(
                                                "px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest",
                                                order?.paid ? "bg-emerald-500 text-white" : "bg-amber-500 text-white"
                                            )}>
                                                {order?.paid ? "Paid" : "Unpaid"}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className={cn(
                                                "p-2 rounded-lg text-white",
                                                order?.paid ? "bg-emerald-600" : "bg-amber-600"
                                            )}>
                                                {order?.paid ? <CheckCircle2 className="h-5 w-5"/> : <Clock className="h-5 w-5"/>}
                                            </div>
                                            <div className="space-y-0.5">
                                                <p className="text-sm font-bold text-slate-800">{text(order?.paymentMethod)}</p>
                                                <p className="text-[10px] font-medium text-slate-500 uppercase tracking-widest">
                                                    {order?.paid ? "Transaction verified" : "Pending payment confirmation"}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {(canCustomerPay || canCustomerCancel) && (
                                        <div className="space-y-3">
                                            {canCustomerPay && (
                                                <Button
                                                    type="button"
                                                    onClick={handlePayNow}
                                                    disabled={isPaying}
                                                    className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl"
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
                                                            className="w-full h-12 border-red-200 text-red-600 hover:bg-red-50 font-bold rounded-xl"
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

                                    {userIsDelivery && order?.status === ORDER_STATUS.SHIPPED && (
                                        <div className="space-y-3">
                                            <Button
                                                type="button"
                                                disabled={statusMutation.isPending}
                                                onClick={() => statusMutation.mutate({status: ORDER_STATUS.DELIVERED})}
                                                className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl"
                                            >
                                                <CheckCircle2 className="h-4 w-4 mr-2"/>
                                                Mark Delivered
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                disabled={statusMutation.isPending}
                                                onClick={() => statusMutation.mutate({status: ORDER_STATUS.RETURNED})}
                                                className="w-full h-12 border-orange-200 text-orange-600 hover:bg-orange-50 font-bold rounded-xl"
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

                                    <div className="pt-2 text-center">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                            Need help with your order?
                                        </p>
                                        <Button
                                            type="button"
                                            variant="link"
                                            disabled={isSupportLoading}
                                            onClick={handleContactSupport}
                                            className="text-blue-600 font-bold text-sm mt-1"
                                        >
                                            <MessageCircle className="h-4 w-4 mr-1.5"/>
                                            {isSupportLoading ? "Opening Chat..." : "Contact Support"}
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
