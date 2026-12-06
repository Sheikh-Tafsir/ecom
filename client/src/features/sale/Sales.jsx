import {useEffect, useCallback} from "react";
import {Link} from "react-router-dom";
import {
    Filter,
    TrendingUp,
    Banknote,
    Package,
    BarChart3,
    Wallet,
    AlertTriangle,
    GitBranch,
    Plus,
} from "lucide-react";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {z} from "zod";
import {Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis, Cell} from "recharts";

import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import PaginationButton from "@/components/common/PaginationButton";
import TableSkeleton from "@/components/common/TableSkeleton";
import StatusBadge from "@/components/common/StatusBadge";
import {Skeleton} from "@/components/ui/skeleton";

import {formatDate} from "@/utils/DateUtils";
import {CURRENCY_SYMBOL, text, num, price} from "@/utils/DisplayUtils";
import {GLOBAL_ERROR, handleErrors} from "@/utils/ErrorUtils";
import {FIRST_PAGE, getQueryString} from "@/utils/PaginationUtils";
import {cn} from "@/lib/utils";

import FormField from "@/components/common/FormField";
import {
    Card,
    CardContent,
    CardFooter,
    CardHeader,
    CardTitle,
    CardDescription,
} from "@/components/ui/card";
import {Input} from "@/components/ui/input";
import {Button} from "@/components/ui/button";
import InputError from "@/components/common/InputError";
import {APP_MODULE} from "@/constants/app.constants";
import {
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from "@/components/ui/chart";

import {ReportDialog} from "@/components/common/ReportDialog";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {useListPage} from "@/hooks/useListPage";
import {fetchSales, useSaleAnalytics} from "./hooks/useSales";

const saleFilterSchema = z.object({
    productName: z.string().optional(),
    fromDate: z.string().optional(),
    toDate: z.string().optional(),
});

const FUNNEL_BADGE_VARIANT = {
    Pending: "amber",
    Accepted: "blueSoft",
    Shipped: "indigo",
    Delivered: "emerald",
    Completed: "emerald",
    Cancelled: "red",
    Rejected: "red",
    Returned: "amber",
    Refunded: "slate",
    Lost: "red",
};

const chartConfig = {
    profit: {
        label: "Profit",
        color: "#2563eb",
    },
    revenue: {
        label: "Revenue",
        color: "#0f766e",
    },
};

export default function Sales() {
    const {
        register,
        handleSubmit,
        reset,
        setError,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(saleFilterSchema),
        defaultValues: {
            productName: "",
            fromDate: "",
            toDate: "",
        },
    });

    const {
        items: sales,
        totalPages,
        filters,
        queryParams,
        query: {isPending: isLedgerPending, isFetching: isLedgerFetching},
        navigate,
    } = useListPage({
        queryKey: (f) => queryKeys.sales.list(f),
        queryFn: fetchSales,
        extraFilters: (qp) => ({
            productName: qp.productName || "",
            fromDate: qp.fromDate || "",
            toDate: qp.toDate || "",
        }),
        errorMessage: "Failed to show sales",
        onError: (error) => handleErrors(error, setError),
    });

    const {productName, fromDate, toDate} = filters;

    const {
        data: analytics,
        isPending: isAnalyticsPending,
        isFetching: isAnalyticsFetching,
    } = useSaleAnalytics({productName, fromDate, toDate});

    useEffect(() => {
        reset({
            productName,
            fromDate,
            toDate,
        });
    }, [productName, fromDate, toDate, reset]);

    const handleFilter = useCallback(
        (data) => {
            navigate(
                getQueryString({
                    ...queryParams,
                    productName: data.productName || undefined,
                    fromDate: data.fromDate || undefined,
                    toDate: data.toDate || undefined,
                    page: FIRST_PAGE,
                }),
                {replace: true}
            );
        },
        [navigate, queryParams]
    );

    const totalRevenue = Number(analytics?.totalRevenue || 0);
    const totalProfit = Number(analytics?.totalProfit || 0);
    const profitMargin = totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : "0.0";
    const showLedgerSkeleton = isLedgerPending || (isLedgerFetching && sales.length === 0);

    return (
        <div className="bg-slate-50 min-h-screen">
            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-8">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-1">
                            Sales &amp; Operations Analytics
                        </h1>
                        <p className="text-sm text-slate-500">
                            Server-aggregated revenue, net profit, order pipeline, and inventory alerts
                        </p>
                    </div>
                    <ReportDialog module={APP_MODULE.SALE}/>
                </div>

                {/* Server-Aggregated KPI Cards */}
                <div
                    className={cn(
                        "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-6 transition-opacity",
                        isAnalyticsFetching && !isAnalyticsPending && "opacity-70"
                    )}
                >
                    {isAnalyticsPending ? (
                        Array.from({length: 4}).map((_, idx) => (
                            <Card key={idx} className="border border-slate-200 shadow-sm bg-white rounded-xl">
                                <CardContent className="p-5 space-y-2.5">
                                    <Skeleton className="h-3.5 w-24"/>
                                    <Skeleton className="h-7 w-32"/>
                                    <Skeleton className="h-3 w-28"/>
                                </CardContent>
                            </Card>
                        ))
                    ) : (
                        <>
                            <Card className="border border-slate-200 shadow-sm bg-white rounded-xl">
                                <CardContent className="p-5 flex items-start justify-between gap-4">
                                    <div>
                                        <p className="text-xs font-medium text-slate-500 mb-1.5">Total Revenue</p>
                                        <h3 className="text-2xl font-semibold text-slate-900 tracking-tight mb-1">
                                            {price(analytics?.totalRevenue ?? 0)}
                                        </h3>
                                        <p className="text-xs text-slate-500 flex items-center gap-1">
                                            <TrendingUp className="w-3.5 h-3.5 text-teal-600"/>
                                            Margin {profitMargin}% across filtered range
                                        </p>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-teal-50 text-teal-600 shrink-0">
                                        <Wallet className="w-5 h-5"/>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="border border-slate-200 shadow-sm bg-white rounded-xl">
                                <CardContent className="p-5 flex items-start justify-between gap-4">
                                    <div>
                                        <p className="text-xs font-medium text-slate-500 mb-1.5">Total Profit</p>
                                        <h3 className="text-2xl font-semibold text-slate-900 tracking-tight mb-1">
                                            {price(analytics?.totalProfit ?? 0)}
                                        </h3>
                                        <p className="text-xs text-blue-600 font-medium">
                                            All {num(analytics?.saleCount ?? 0)} matching entries
                                        </p>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600 shrink-0">
                                        <Banknote className="w-5 h-5"/>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="border border-slate-200 shadow-sm bg-white rounded-xl">
                                <CardContent className="p-5 flex items-start justify-between gap-4">
                                    <div>
                                        <p className="text-xs font-medium text-slate-500 mb-1.5">Units Sold</p>
                                        <h3 className="text-2xl font-semibold text-slate-900 tracking-tight mb-1">
                                            {num(analytics?.totalUnits ?? 0)}
                                        </h3>
                                        <p className="text-xs text-emerald-700 font-medium">
                                            Total units dispatched
                                        </p>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600 shrink-0">
                                        <Package className="w-5 h-5"/>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="border border-slate-200 shadow-sm bg-white rounded-xl">
                                <CardContent className="p-5 flex items-start justify-between gap-4">
                                    <div>
                                        <p className="text-xs font-medium text-slate-500 mb-1.5">Avg. Profit / Entry</p>
                                        <h3 className="text-2xl font-semibold text-slate-900 tracking-tight mb-1">
                                            {price(analytics?.avgProfit ?? 0)}
                                        </h3>
                                        <p className="text-xs text-amber-700 font-medium">
                                            Across filtered period
                                        </p>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600 shrink-0">
                                        <BarChart3 className="w-5 h-5"/>
                                    </div>
                                </CardContent>
                            </Card>
                        </>
                    )}
                </div>

                {/* Main Content Grid */}
                <div className="grid lg:grid-cols-12 gap-6 items-start">
                    {/* Filter Sidebar */}
                    <Card className="lg:col-span-3 border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white lg:sticky lg:top-24">
                        <form onSubmit={handleSubmit(handleFilter)}>
                            <CardHeader className="bg-slate-50 border-b border-slate-200 px-6 py-4">
                                <CardTitle className="text-base font-semibold text-slate-900 flex items-center gap-2.5">
                                    <div className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-700">
                                        <Filter className="w-4 h-4"/>
                                    </div>
                                    Narrow Results
                                </CardTitle>
                            </CardHeader>

                            <CardContent className="space-y-5 p-6">
                                <InputError errors={errors} field={GLOBAL_ERROR}/>

                                <FormField label="Product Name" field="productName" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Input
                                        placeholder="Search by product..."
                                        className="h-10 rounded-lg border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                        {...register("productName")}
                                    />
                                </FormField>

                                <FormField label="From Date" field="fromDate" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Input
                                        type="date"
                                        className="h-10 rounded-lg border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                        {...register("fromDate")}
                                    />
                                </FormField>

                                <FormField label="To Date" field="toDate" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Input
                                        type="date"
                                        className="h-10 rounded-lg border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                        {...register("toDate")}
                                    />
                                </FormField>
                            </CardContent>

                            <CardFooter className="px-6 pb-6 pt-0">
                                <Button
                                    type="submit"
                                    className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors"
                                >
                                    Apply Filters
                                    <TrendingUp className="w-4 h-4 ml-2"/>
                                </Button>
                            </CardFooter>
                        </form>
                    </Card>

                    <div className="lg:col-span-9 min-w-0 space-y-6">
                        {/* Charts Row */}
                        <div className="grid xl:grid-cols-2 gap-6">
                            {/* Revenue & Profit Trend */}
                            <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                                <CardHeader className="px-6 py-4 border-b border-slate-200 bg-slate-50">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <CardTitle className="text-base font-semibold text-slate-900">
                                                Revenue &amp; Profit Trend
                                            </CardTitle>
                                            <CardDescription className="text-xs text-slate-500 mt-0.5">
                                                Daily aggregated performance
                                            </CardDescription>
                                        </div>
                                        <div className="p-2 bg-white rounded-lg border border-slate-200">
                                            <TrendingUp className="w-4 h-4 text-teal-600"/>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6">
                                    {isAnalyticsPending ? (
                                        <Skeleton className="h-[280px] w-full rounded-lg"/>
                                    ) : analytics?.profitTrend?.length > 0 ? (
                                        <ChartContainer config={chartConfig} className="h-[280px] w-full">
                                            <AreaChart data={analytics.profitTrend}>
                                                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#f1f5f9"/>
                                                <XAxis
                                                    dataKey="date"
                                                    tickLine={false}
                                                    tickMargin={8}
                                                    axisLine={false}
                                                    tick={{fill: "#64748b", fontWeight: 500, fontSize: 11}}
                                                />
                                                <YAxis
                                                    tickLine={false}
                                                    axisLine={false}
                                                    tick={{fill: "#64748b", fontWeight: 500, fontSize: 11}}
                                                    tickFormatter={(value) => `${CURRENCY_SYMBOL}${value}`}
                                                />
                                                <ChartTooltip
                                                    cursor={{fill: "#f8fafc"}}
                                                    content={<ChartTooltipContent/>}
                                                />
                                                <Area
                                                    type="monotone"
                                                    dataKey="revenue"
                                                    stroke="#0f766e"
                                                    fill="#99f6e4"
                                                    fillOpacity={0.35}
                                                    strokeWidth={2}
                                                />
                                                <Area
                                                    type="monotone"
                                                    dataKey="profit"
                                                    stroke="#2563eb"
                                                    fill="#bfdbfe"
                                                    fillOpacity={0.5}
                                                    strokeWidth={2}
                                                />
                                            </AreaChart>
                                        </ChartContainer>
                                    ) : (
                                        <div className="h-[280px] flex items-center justify-center text-sm text-slate-500">
                                            No trend data for selected filters.
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Top Products */}
                            <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                                <CardHeader className="px-6 py-4 border-b border-slate-200 bg-slate-50">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <CardTitle className="text-base font-semibold text-slate-900">
                                                Top Performing Products
                                            </CardTitle>
                                            <CardDescription className="text-xs text-slate-500 mt-0.5">
                                                Top products ranked across all matching sales
                                            </CardDescription>
                                        </div>
                                        <div className="p-2 bg-white rounded-lg border border-slate-200">
                                            <BarChart3 className="w-4 h-4 text-blue-600"/>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6">
                                    {isAnalyticsPending ? (
                                        <Skeleton className="h-[280px] w-full rounded-lg"/>
                                    ) : analytics?.topProducts?.length > 0 ? (
                                        <ChartContainer config={chartConfig} className="h-[280px] w-full">
                                            <BarChart data={analytics.topProducts}>
                                                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#f1f5f9"/>
                                                <XAxis
                                                    dataKey="name"
                                                    tickLine={false}
                                                    tickMargin={8}
                                                    axisLine={false}
                                                    tick={{fill: "#64748b", fontWeight: 500, fontSize: 11}}
                                                />
                                                <YAxis
                                                    tickLine={false}
                                                    axisLine={false}
                                                    tick={{fill: "#64748b", fontWeight: 500, fontSize: 11}}
                                                    tickFormatter={(value) => `${CURRENCY_SYMBOL}${value}`}
                                                />
                                                <ChartTooltip
                                                    cursor={{fill: "#f8fafc"}}
                                                    content={<ChartTooltipContent hideLabel/>}
                                                />
                                                <Bar dataKey="profit" radius={[6, 6, 0, 0]} barSize={32}>
                                                    {analytics.topProducts.map((entry, index) => (
                                                        <Cell
                                                            key={`cell-${entry.productId || index}`}
                                                            fill={index % 2 === 0 ? "#2563eb" : "#4f46e5"}
                                                        />
                                                    ))}
                                                </Bar>
                                            </BarChart>
                                        </ChartContainer>
                                    ) : (
                                        <div className="h-[280px] flex items-center justify-center text-sm text-slate-500">
                                            No product sales for selected filters.
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>

                        {/* Order Funnel & Low Stock Alerts */}
                        <div className="grid xl:grid-cols-2 gap-6">
                            {/* Order Pipeline */}
                            <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                                <CardHeader className="px-6 py-4 border-b border-slate-200 bg-slate-50">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <CardTitle className="text-base font-semibold text-slate-900">
                                                Order Pipeline Funnel
                                            </CardTitle>
                                            <CardDescription className="text-xs text-slate-500 mt-0.5">
                                                Status breakdown during selected date range
                                            </CardDescription>
                                        </div>
                                        <div className="p-2 bg-white rounded-lg border border-slate-200">
                                            <GitBranch className="w-4 h-4 text-indigo-600"/>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-5">
                                    {isAnalyticsPending ? (
                                        <div className="space-y-3">
                                            {[1, 2, 3, 4].map((i) => (
                                                <Skeleton key={i} className="h-9 w-full rounded-lg"/>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="space-y-2.5">
                                            {analytics?.orderFunnel?.map((stage) => (
                                                <div
                                                    key={stage.status}
                                                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-slate-100 bg-slate-50/70"
                                                >
                                                    <div className="flex items-center gap-2.5">
                                                        <StatusBadge variant={FUNNEL_BADGE_VARIANT[stage.status] || "slate"}>
                                                            {stage.status}
                                                        </StatusBadge>
                                                        <span className="text-xs text-slate-500">
                                                            {num(stage.count)} {stage.count === 1 ? "order" : "orders"}
                                                        </span>
                                                    </div>
                                                    <span className="text-sm font-medium text-slate-900">
                                                        {price(stage.totalAmount)}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Low Stock Alerts */}
                            <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                                <CardHeader className="px-6 py-4 border-b border-slate-200 bg-slate-50">
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <CardTitle className="text-base font-semibold text-slate-900">
                                                Low Stock Alerts
                                            </CardTitle>
                                            <CardDescription className="text-xs text-slate-500 mt-0.5">
                                                Active products with 10 or fewer units remaining
                                            </CardDescription>
                                        </div>
                                        <Button
                                            asChild
                                            variant="outline"
                                            size="sm"
                                            className="h-8 rounded-lg border-slate-200 text-xs font-medium shrink-0"
                                        >
                                            <Link to="/stocks/create">
                                                <Plus className="w-3.5 h-3.5 mr-1"/>
                                                Restock
                                            </Link>
                                        </Button>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-5">
                                    {isAnalyticsPending ? (
                                        <div className="space-y-3">
                                            {[1, 2, 3, 4].map((i) => (
                                                <Skeleton key={i} className="h-10 w-full rounded-lg"/>
                                            ))}
                                        </div>
                                    ) : analytics?.lowStockAlerts?.length > 0 ? (
                                        <div className="space-y-2.5">
                                            {analytics.lowStockAlerts.map((item) => (
                                                <Link
                                                    key={item.id}
                                                    to={`/products/${item.id}`}
                                                    className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
                                                >
                                                    <div className="min-w-0 flex items-center gap-2.5">
                                                        <AlertTriangle
                                                            className={cn(
                                                                "w-4 h-4 shrink-0",
                                                                item.quantity <= 0 ? "text-red-600" : "text-amber-500"
                                                            )}
                                                        />
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-medium text-slate-900 truncate">
                                                                {text(item.name)}
                                                            </p>
                                                            <p className="text-xs text-slate-500">
                                                                {price(item.price)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <StatusBadge variant={item.quantity <= 0 ? "red" : "amber"}>
                                                        {num(item.quantity)} left
                                                    </StatusBadge>
                                                </Link>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="py-10 text-center text-sm text-slate-500">
                                            All active products are well stocked.
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>

                        {/* Detailed Sales Table */}
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2.5">
                                    <Package className="w-5 h-5 text-blue-600"/>
                                    Transaction Ledger
                                </h2>
                            </div>
                            <div className="overflow-x-auto">
                                <Table className="bg-white">
                                    <TableHeader>
                                        <TableRow className="bg-slate-50 border-b border-slate-200 hover:bg-slate-50 transition-none">
                                            <TableHead className="text-xs font-medium text-slate-600 px-6 py-3.5">
                                                Product
                                            </TableHead>
                                            <TableHead className="text-xs font-medium text-slate-600 px-6 py-3.5 text-center">
                                                Volume
                                            </TableHead>
                                            <TableHead className="text-xs font-medium text-slate-600 px-6 py-3.5 text-center">
                                                Profitability
                                            </TableHead>
                                            <TableHead className="text-xs font-medium text-slate-600 px-6 py-3.5 text-right">
                                                Timestamp
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>

                                    <TableBody className={cn(isLedgerFetching && sales.length > 0 && "opacity-60 transition-opacity")}>
                                        {showLedgerSkeleton ? (
                                            <TableSkeleton columns={4} rows={6} cellClassName="px-6 py-4"/>
                                        ) : sales && sales.length > 0 ? (
                                            sales.map((item) => (
                                                <TableRow
                                                    key={item.id}
                                                    className="group hover:bg-slate-50 border-b border-slate-100 transition-colors"
                                                >
                                                    <TableCell className="px-6 py-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center">
                                                                <TrendingUp className="w-4 h-4 text-blue-600"/>
                                                            </div>
                                                            <span className="font-medium text-slate-900 group-hover:text-blue-700 transition-colors">
                                                                {text(item.productName)}
                                                            </span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="px-6 py-4 text-center">
                                                        <span className="inline-flex items-center px-3 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                                                            {num(item.quantity)} units
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="px-6 py-4 text-center">
                                                        <span className="font-semibold text-emerald-700">
                                                            {price(item.profit)}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="px-6 py-4 text-right">
                                                        <div className="flex flex-col items-end">
                                                            <span className="text-sm text-slate-700">
                                                                {formatDate(item.createdAt)}
                                                            </span>
                                                            <span className="text-xs text-slate-400">
                                                                Verified Sale
                                                            </span>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        ) : (
                                            <TableRow>
                                                <TableCell colSpan={4} className="py-16 text-center">
                                                    <div className="flex flex-col items-center gap-2 text-slate-500">
                                                        <div className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center mb-1">
                                                            <Banknote className="w-6 h-6 text-slate-400"/>
                                                        </div>
                                                        <p className="text-sm font-medium text-slate-700">No Sales Records</p>
                                                        <p className="text-xs text-slate-500">Your sales data will appear here once processed</p>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </div>

                        <div className="flex items-center justify-center py-2">
                            <PaginationButton totalPages={totalPages}/>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
