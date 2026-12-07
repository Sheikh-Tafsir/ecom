import {useEffect, useCallback, useState} from "react";
import {useForm, Controller} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {z} from "zod";
import {Filter, PackageOpen} from "lucide-react";

import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import PaginationButton from "@/components/common/PaginationButton";
import TableSkeleton from "@/components/common/TableSkeleton";
import {hasPermission, isAdmin} from "@/utils/AuthUtils";
import {formatDateAndTime} from "@/utils/DateUtils";
import {GLOBAL_ERROR, handleErrors} from "@/utils/ErrorUtils";
import {FIRST_PAGE, getQueryString, ALL_SELECTED, getSelectValue} from "@/utils/PaginationUtils";
import FormField from "@/components/common/FormField";
import {
    Card,
    CardContent,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card.jsx";
import {Input} from "@/components/ui/input";
import {Button} from "@/components/ui/button";
import {AlertAction} from "@/components/common/AlertAction";
import {APP_MODULE, ALERT_TYPE} from "@/constants/app.constants";
import {PERMISSION} from "@/constants/auth.constants";
import {ORDER_STATUS} from "@/constants/order.constants";
import InputError from "@/components/common/InputError";
import {useUserStore} from "@/store/useUserStore";
import StatusBadge from "@/components/common/StatusBadge";
import {ReportDialog} from "@/components/common/ReportDialog";
import AssignCourierDialog from "./components/AssignCourierDialog";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {useListPage} from "@/hooks/useListPage";
import {cn} from "@/lib/utils";
import {text, price} from "@/utils/DisplayUtils";
import {
    DELIVERY_VISIBLE_STATUSES,
    fetchOrders,
    useOrderListMutations,
    useOrderListRealtime,
} from "./hooks/useOrders";

const ORDER_STATUS_VARIANT = {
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
};

const ADMIN_TRANSITIONS = {
    [ORDER_STATUS.PENDING]: [
        {status: ORDER_STATUS.ACCEPTED, label: "Accept", className: "text-emerald-600 focus:text-emerald-600"},
        {status: ORDER_STATUS.CANCELLED, label: "Cancel", className: "text-slate-600 focus:text-slate-600"},
        {status: ORDER_STATUS.REJECTED, label: "Reject", className: "text-red-600 focus:text-red-600"},
    ],
    [ORDER_STATUS.ACCEPTED]: [
        {status: ORDER_STATUS.SHIPPED, label: "Mark Shipped", className: "text-indigo-600 focus:text-indigo-600"},
        {status: ORDER_STATUS.CANCELLED, label: "Cancel", className: "text-slate-600 focus:text-slate-600"},
        {status: ORDER_STATUS.REJECTED, label: "Reject", className: "text-red-600 focus:text-red-600"},
        {status: ORDER_STATUS.REFUNDED, label: "Mark Refunded", className: "text-amber-600 focus:text-amber-600"},
    ],
    [ORDER_STATUS.SHIPPED]: [
        {status: ORDER_STATUS.DELIVERED, label: "Mark Delivered", className: "text-emerald-600 focus:text-emerald-600"},
        {status: ORDER_STATUS.LOST, label: "Mark Lost", className: "text-orange-600 focus:text-orange-600"},
        {status: ORDER_STATUS.RETURNED, label: "Mark Returned", className: "text-red-600 focus:text-red-600"},
    ],
    [ORDER_STATUS.DELIVERED]: [
        {status: ORDER_STATUS.COMPLETED, label: "Complete", className: "text-blue-600 focus:text-blue-600"},
    ],
    [ORDER_STATUS.LOST]: [
        {status: ORDER_STATUS.REFUNDED, label: "Mark Refunded", className: "text-amber-600 focus:text-amber-600"},
    ],
    [ORDER_STATUS.RETURNED]: [
        {status: ORDER_STATUS.REFUNDED, label: "Mark Refunded", className: "text-amber-600 focus:text-amber-600"},
    ],
};

const orderFilterSchema = z.object({
    productName: z.string().optional(),
    fromDate: z.string().optional(),
    toDate: z.string().optional(),
    status: z.string().optional(),
});

const Orders = () => {
    const {user} = useUserStore();

    const userIsAdmin = isAdmin(user);
    const isDeliveryOnly = !userIsAdmin && hasPermission(user, PERMISSION.DELIVERY_MAN_ACCESS);
    const defaultStatus = isDeliveryOnly ? ORDER_STATUS.SHIPPED : ORDER_STATUS.PENDING;

    const statusOptions = isDeliveryOnly
        ? DELIVERY_VISIBLE_STATUSES
        : Object.values(ORDER_STATUS);

    const {
        register,
        handleSubmit,
        reset,
        setError,
        formState: {errors},
        control,
    } = useForm({
        resolver: zodResolver(orderFilterSchema),
        defaultValues: {
            productName: "",
            fromDate: "",
            toDate: "",
            status: defaultStatus,
        },
    });

    const {
        items: orders,
        totalPages,
        filters,
        queryParams,
        query: {isPending: isOrdersPending, isFetching: isOrdersFetching},
        navigate,
    } = useListPage({
        queryKey: (f) => queryKeys.orders.list(f),
        queryFn: fetchOrders,
        extraFilters: (qp) => ({
            productName: qp.productName || "",
            fromDate: qp.fromDate || "",
            toDate: qp.toDate || "",
            status: qp.status || defaultStatus,
        }),
        errorMessage: "Failed to show orders",
        onError: (error) => handleErrors(error, setError),
    });

    const {changeStatusMutation, assignCourierMutation, cancelOrderMutation} = useOrderListMutations();
    const [courierDialog, setCourierDialog] = useState({open: false, order: null, mode: "ship"});
    useOrderListRealtime();
    const {productName, fromDate, toDate, status} = filters;

    useEffect(() => {
        reset({
            productName,
            fromDate,
            toDate,
            status,
        });
    }, [productName, fromDate, toDate, status, reset]);

    const handleFilter = useCallback(
        (data) => {
            navigate(
                getQueryString({
                    ...queryParams,
                    productName: data.productName || undefined,
                    fromDate: data.fromDate || undefined,
                    toDate: data.toDate || undefined,
                    status: data.status || undefined,
                    page: FIRST_PAGE,
                }),
                {replace: true}
            );
        },
        [navigate, queryParams]
    );

    const isMutating = changeStatusMutation.isPending || assignCourierMutation.isPending || cancelOrderMutation.isPending;
    const showOrdersSkeleton = isOrdersPending || (isOrdersFetching && orders.length === 0);

    return (
        <div className="bg-slate-50 min-h-screen">

            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-1">
                            {userIsAdmin
                                ? "Manage Orders"
                                : isDeliveryOnly
                                    ? "Delivery Queue"
                                    : "My Orders"}
                        </h1>
                        <p className="text-sm text-slate-500">
                            {userIsAdmin
                                ? "Review, fulfill, and track customer orders"
                                : isDeliveryOnly
                                    ? "Manage shipped deliveries and returns"
                                    : "Track and manage your recent purchases"}
                        </p>
                    </div>
                    {userIsAdmin && <ReportDialog module={APP_MODULE.ORDER}/>}
                </div>

                <div className="grid lg:grid-cols-12 gap-6 items-start">
                    {/* Filter Sidebar */}
                    <Card className="lg:col-span-3 border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white lg:sticky lg:top-20">
                        <form onSubmit={handleSubmit(handleFilter)}>
                            <CardHeader className="bg-white border-b border-slate-200 px-5 py-4">
                                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                                    <Filter className="w-4 h-4 text-slate-500"/>
                                    Filter Orders
                                </CardTitle>
                            </CardHeader>

                            <CardContent className="space-y-4 p-5">
                                <InputError errors={errors} field={GLOBAL_ERROR}/>

                                <FormField
                                    label="Order Status"
                                    field="status"
                                    errors={errors}
                                    labelClassName="text-xs font-medium text-slate-700"
                                >
                                    <Controller
                                        name="status"
                                        control={control}
                                        render={({field}) => (
                                            <Select
                                                onValueChange={field.onChange}
                                                value={getSelectValue(field.value)}
                                            >
                                                <SelectTrigger className="h-10 rounded-lg border-slate-200">
                                                    <SelectValue placeholder="Select Status"/>
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value={ALL_SELECTED}>All Status</SelectItem>
                                                    {statusOptions.map((statusOption) => (
                                                        <SelectItem key={statusOption} value={statusOption}>
                                                            {statusOption}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        )}
                                    />
                                </FormField>

                                <FormField
                                    label="Product Name"
                                    field="productName"
                                    errors={errors}
                                    labelClassName="text-xs font-medium text-slate-700"
                                >
                                    <Input
                                        placeholder="Search by name..."
                                        className="h-10 rounded-lg border-slate-200"
                                        {...register("productName")}
                                    />
                                </FormField>

                                <FormField
                                    label="From Date"
                                    field="fromDate"
                                    errors={errors}
                                    labelClassName="text-xs font-medium text-slate-700"
                                >
                                    <Input
                                        type="date"
                                        className="h-10 rounded-lg border-slate-200"
                                        {...register("fromDate")}
                                    />
                                </FormField>

                                <FormField
                                    label="To Date"
                                    field="toDate"
                                    errors={errors}
                                    labelClassName="text-xs font-medium text-slate-700"
                                >
                                    <Input
                                        type="date"
                                        className="h-10 rounded-lg border-slate-200"
                                        {...register("toDate")}
                                    />
                                </FormField>
                            </CardContent>

                            <CardFooter className="px-5 pb-5 pt-0">
                                <Button
                                    type="submit"
                                    className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
                                >
                                    Apply Filters
                                </Button>
                            </CardFooter>
                        </form>
                    </Card>

                    <div className="lg:col-span-9 min-w-0 space-y-6">
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                            <Table className="bg-white">
                                <TableHeader>
                                    <TableRow className="bg-slate-50 border-b border-slate-200 hover:bg-slate-50">
                                        <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5">Customer</TableHead>
                                        <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5">Total Amount</TableHead>
                                        <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5">Date &amp; Time</TableHead>
                                        <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5 text-center">Payment</TableHead>
                                        <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5 text-center">Paid</TableHead>
                                        <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5 text-center">Status</TableHead>
                                        <TableHead className="text-xs font-medium text-slate-600 px-5 py-3.5 text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody className={cn(isOrdersFetching && orders.length > 0 && "opacity-60 transition-opacity")}>
                                    {showOrdersSkeleton ? (
                                        <TableSkeleton columns={7} rows={6} cellClassName="px-5 py-3.5"/>
                                    ) : orders && orders.length > 0 ? (
                                        orders.map((item) => (
                                            <TableRow
                                                key={item.id}
                                                className="group hover:bg-slate-50 border-b border-slate-100 transition-colors"
                                            >
                                                <TableCell className="px-5 py-3.5">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-xs font-medium text-slate-700 shrink-0">
                                                            {(item.userName || "U").slice(0, 1).toUpperCase()}
                                                        </div>
                                                        <span className="text-sm font-medium text-slate-900">{text(item.userName)}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-5 py-3.5">
                                                    <span className="text-sm font-semibold text-slate-900">{price(item.totalPrice)}</span>
                                                </TableCell>
                                                <TableCell className="px-5 py-3.5">
                                                    <span className="text-xs text-slate-500">{formatDateAndTime(item.createdAt)}</span>
                                                </TableCell>
                                                <TableCell className="px-5 py-3.5 text-center">
                                                    <span className="text-xs text-slate-600">{text(item.paymentMethod)}</span>
                                                </TableCell>
                                                <TableCell className="px-5 py-3.5 text-center">
                                                    <span className="text-xs text-slate-600">{item.paid ? "Yes" : "No"}</span>
                                                </TableCell>
                                                <TableCell className="px-5 py-3.5 text-center">
                                                    <StatusBadge variant={ORDER_STATUS_VARIANT[item.status]}>
                                                        {item.status}
                                                    </StatusBadge>
                                                    {item.deliveryManName && (
                                                        <span className="block text-[11px] text-slate-500 mt-1 truncate max-w-[140px] mx-auto">
                                                            Courier: {item.deliveryManName}
                                                        </span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="px-5 py-3.5 text-right">
                                                    <div className="flex justify-end gap-2">
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            className="h-8 px-3 rounded-lg font-medium text-xs text-slate-700 border-slate-200 hover:bg-slate-50"
                                                            onClick={() => navigate(`/orders/${item.id}`)}
                                                        >
                                                            View
                                                        </Button>

                                                        {userIsAdmin ? (
                                                            ADMIN_TRANSITIONS[item.status]?.length > 0 && (
                                                                <DropdownMenu>
                                                                    <DropdownMenuTrigger asChild>
                                                                        <Button
                                                                            type="button"
                                                                            variant="outline"
                                                                            size="sm"
                                                                            disabled={isMutating}
                                                                            className="h-8 px-3 rounded-lg font-medium text-xs text-slate-700 border-slate-200 hover:bg-slate-50"
                                                                        >
                                                                            Actions
                                                                        </Button>
                                                                    </DropdownMenuTrigger>
                                                                    <DropdownMenuContent align="end" className="w-48">
                                                                        {ADMIN_TRANSITIONS[item.status].map((action) => (
                                                                            <DropdownMenuItem
                                                                                key={action.status}
                                                                                className={cn("font-medium text-xs", action.className)}
                                                                                onClick={() => {
                                                                                    if (action.status === ORDER_STATUS.SHIPPED) {
                                                                                        setCourierDialog({open: true, order: item, mode: "ship"});
                                                                                        return;
                                                                                    }
                                                                                    changeStatusMutation.mutate({
                                                                                        id: item.id,
                                                                                        status: action.status,
                                                                                    });
                                                                                }}
                                                                            >
                                                                                {action.label}
                                                                            </DropdownMenuItem>
                                                                        ))}
                                                                        {[ORDER_STATUS.ACCEPTED, ORDER_STATUS.SHIPPED].includes(item.status) && (
                                                                            <DropdownMenuItem
                                                                                className="font-medium text-xs text-blue-600 focus:text-blue-600"
                                                                                onClick={() => setCourierDialog({open: true, order: item, mode: "assign"})}
                                                                            >
                                                                                {item.deliveryManId ? "Reassign Courier" : "Assign Courier"}
                                                                            </DropdownMenuItem>
                                                                        )}
                                                                    </DropdownMenuContent>
                                                                </DropdownMenu>
                                                            )
                                                        ) : isDeliveryOnly ? (
                                                            item.status === ORDER_STATUS.SHIPPED && (
                                                                <div className="flex gap-2">
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        size="sm"
                                                                        disabled={isMutating}
                                                                        className="h-8 px-3 rounded-lg font-medium text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                                                                        onClick={() =>
                                                                            changeStatusMutation.mutate({
                                                                                id: item.id,
                                                                                status: ORDER_STATUS.DELIVERED,
                                                                            })
                                                                        }
                                                                    >
                                                                        Deliver
                                                                    </Button>
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        size="sm"
                                                                        disabled={isMutating}
                                                                        className="h-8 px-3 rounded-lg font-medium text-xs text-orange-700 border-orange-200 hover:bg-orange-50"
                                                                        onClick={() =>
                                                                            changeStatusMutation.mutate({
                                                                                id: item.id,
                                                                                status: ORDER_STATUS.RETURNED,
                                                                            })
                                                                        }
                                                                    >
                                                                        Return
                                                                    </Button>
                                                                </div>
                                                            )
                                                        ) : (
                                                            item.status === ORDER_STATUS.PENDING && (
                                                                <AlertAction
                                                                    onConfirm={() => cancelOrderMutation.mutate(item.id)}
                                                                    type={ALERT_TYPE.DELETE}
                                                                    description="Cancel this pending order? Reserved items will be returned to inventory."
                                                                    css="h-8 px-3 rounded-lg font-medium text-xs"
                                                                />
                                                            )
                                                        )}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    ) : (
                                        <TableRow>
                                            <TableCell colSpan={7} className="py-16 text-center">
                                                <div className="flex flex-col items-center gap-2">
                                                    <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center mb-1">
                                                        <PackageOpen className="w-5 h-5 text-slate-400"/>
                                                    </div>
                                                    <p className="text-sm font-medium text-slate-700">No orders found</p>
                                                    <p className="text-xs text-slate-500">Try adjusting your filters</p>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        <PaginationButton totalPages={totalPages}/>
                    </div>
                </div>
            </div>

            {userIsAdmin && (
                <AssignCourierDialog
                    open={courierDialog.open}
                    onOpenChange={(open) => setCourierDialog((prev) => ({...prev, open}))}
                    order={courierDialog.order}
                    mode={courierDialog.mode}
                    isSubmitting={changeStatusMutation.isPending || assignCourierMutation.isPending}
                    onConfirm={async ({deliveryManId, comment}) => {
                        if (!courierDialog.order?.id) return;
                        try {
                            if (courierDialog.mode === "ship") {
                                await changeStatusMutation.mutateAsync({
                                    id: courierDialog.order.id,
                                    status: ORDER_STATUS.SHIPPED,
                                    deliveryManId,
                                    comment,
                                });
                            } else {
                                await assignCourierMutation.mutateAsync({
                                    id: courierDialog.order.id,
                                    deliveryManId,
                                    comment,
                                });
                            }
                            setCourierDialog({open: false, order: null, mode: "ship"});
                        } catch {
                            // Error toast handled by mutation onError
                        }
                    }}
                />
            )}
        </div>
    );
};

export default Orders;
