import {useEffect, useMemo, useCallback} from "react";
import {Filter, TrendingUp, Banknote, Package, BarChart3, PieChart} from "lucide-react";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {z} from "zod";
import {Bar, BarChart, CartesianGrid, XAxis, YAxis, Cell} from "recharts";

import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";


import PaginationButton from "@/components/common/PaginationButton";
import PageLoadingOverlay from "@/components/common/pageLoadingOverlay/PageLoadingOverlay";

import {formatDate} from "@/utils/DateUtils";
import {CURRENCY_SYMBOL, text, num, price} from "@/utils/DisplayUtils";
import {GLOBAL_ERROR, handleErrors} from "@/utils/ErrorUtils";
import {FIRST_PAGE, getQueryString} from "@/utils/PaginationUtils";

import FormField from "@/components/common/FormField";
import {
    Card,
    CardContent,
    CardFooter,
    CardHeader,
    CardTitle,
    CardDescription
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
import {fetchSales} from "./hooks/useSales";

const saleFilterSchema = z.object({
    productName: z.string().optional(),
    fromDate: z.string().optional(),
    toDate: z.string().optional(),
});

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
        query: {isPending: isPageLoading},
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

    // Dashboard Calculations
    const stats = useMemo(() => {
        if (!sales.length) return null;

        const totalProfit = sales.reduce((sum, item) => sum + (item.profit || 0), 0);
        const totalUnits = sales.reduce((sum, item) => sum + (item.quantity || 0), 0);
        const avgProfit = totalProfit / sales.length;

        // Group by product for chart
        const productStats = sales.reduce((acc, item) => {
            if (!acc[item.productName]) {
                acc[item.productName] = {name: item.productName, profit: 0, units: 0};
            }
            acc[item.productName].profit += item.profit || 0;
            acc[item.productName].units += item.quantity || 0;
            return acc;
        }, {});

        const chartData = Object.values(productStats)
            .sort((a, b) => b.profit - a.profit)
            .slice(0, 8); // Top 8 products

        return {
            totalProfit: totalProfit.toFixed(2),
            totalUnits,
            avgProfit: avgProfit.toFixed(2),
            saleCount: sales.length,
            chartData
        };
    }, [sales]);

    const chartConfig = {
        profit: {
            label: "Profit",
            color: "hsl(var(--chart-1))",
        },
    };

    return (
        <div className="bg-slate-50 min-h-screen">
            {isPageLoading && <PageLoadingOverlay/>}

            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-8">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-1">Sales Analytics</h1>
                        <p className="text-sm text-slate-500">Empower your business with data-driven insights</p>
                    </div>
                    <ReportDialog module={APP_MODULE.SALE}/>
                </div>

                {/* Dashboard Stats */}
                {stats && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
                        <Card className="border border-slate-200 shadow-sm bg-white rounded-xl">
                            <CardContent className="p-5 flex items-start justify-between gap-4">
                                <div>
                                    <p className="text-xs font-medium text-slate-500 mb-1.5">Total Profit</p>
                                    <h3 className="text-2xl font-semibold text-slate-900 tracking-tight mb-1">{price(stats.totalProfit)}</h3>
                                    <p className="text-xs text-slate-500 flex items-center gap-1">
                                        <TrendingUp className="w-3.5 h-3.5 text-blue-600"/> Based on current page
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
                                    <h3 className="text-2xl font-semibold text-slate-900 tracking-tight mb-1">{stats.totalUnits}</h3>
                                    <p className="text-xs text-emerald-700 font-medium">Items dispatched</p>
                                </div>
                                <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600 shrink-0">
                                    <Package className="w-5 h-5"/>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="border border-slate-200 shadow-sm bg-white rounded-xl">
                            <CardContent className="p-5 flex items-start justify-between gap-4">
                                <div>
                                    <p className="text-xs font-medium text-slate-500 mb-1.5">Avg. Profit</p>
                                    <h3 className="text-2xl font-semibold text-slate-900 tracking-tight mb-1">{price(stats.avgProfit)}</h3>
                                    <p className="text-xs text-amber-700 font-medium">Per sale average</p>
                                </div>
                                <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600 shrink-0">
                                    <BarChart3 className="w-5 h-5"/>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="border border-slate-200 shadow-sm bg-white rounded-xl">
                            <CardContent className="p-5 flex items-start justify-between gap-4">
                                <div>
                                    <p className="text-xs font-medium text-slate-500 mb-1.5">Sale Transactions</p>
                                    <h3 className="text-2xl font-semibold text-slate-900 tracking-tight mb-1">{stats.saleCount}</h3>
                                    <p className="text-xs text-slate-600 font-medium">Entries processed</p>
                                </div>
                                <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700 shrink-0">
                                    <PieChart className="w-5 h-5"/>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* Main Content Grid */}
                <div className="grid lg:grid-cols-12 gap-6 items-start">
                    {/* Filter Sidebar */}
                    <Card
                        className='lg:col-span-3 border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white lg:sticky lg:top-24'>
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
                        {/* Profit Visualization Chart */}
                        {stats && stats.chartData.length > 0 && (
                            <Card
                                className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                                <CardHeader className="px-6 py-4 border-b border-slate-200 bg-slate-50">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <CardTitle className="text-base font-semibold text-slate-900">Product Performance</CardTitle>
                                            <CardDescription className="text-xs text-slate-500 mt-0.5">Profit comparison of top selling products</CardDescription>
                                        </div>
                                        <div className="p-2 bg-white rounded-lg border border-slate-200">
                                            <BarChart3 className="w-5 h-5 text-blue-600"/>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6">
                                    <ChartContainer config={chartConfig} className="h-[340px] w-full">
                                        <BarChart data={stats.chartData}>
                                            <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#f1f5f9"/>
                                            <XAxis
                                                dataKey="name"
                                                tickLine={false}
                                                tickMargin={10}
                                                axisLine={false}
                                                tick={{fill: '#64748b', fontWeight: 500, fontSize: 11}}
                                            />
                                            <YAxis
                                                tickLine={false}
                                                axisLine={false}
                                                tick={{fill: '#64748b', fontWeight: 500, fontSize: 11}}
                                                tickFormatter={(value) => `${CURRENCY_SYMBOL}${value}`}
                                            />
                                            <ChartTooltip
                                                cursor={{fill: '#f8fafc'}}
                                                content={<ChartTooltipContent hideLabel/>}
                                            />
                                            <Bar dataKey="profit" radius={[6, 6, 0, 0]} barSize={36}>
                                                {stats.chartData.map((entry, index) => (
                                                    <Cell key={`cell-${index}`}
                                                          fill={index % 2 == 0 ? "#2563eb" : "#4f46e5"}/>
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    </ChartContainer>
                                </CardContent>
                            </Card>
                        )}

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
                                        <TableRow
                                            className="bg-slate-50 border-b border-slate-200 hover:bg-slate-50 transition-none">
                                            <TableHead
                                                className="text-xs font-medium text-slate-600 px-6 py-3.5">Product</TableHead>
                                            <TableHead
                                                className="text-xs font-medium text-slate-600 px-6 py-3.5 text-center">Volume</TableHead>
                                            <TableHead
                                                className="text-xs font-medium text-slate-600 px-6 py-3.5 text-center">Profitability</TableHead>
                                            <TableHead
                                                className="text-xs font-medium text-slate-600 px-6 py-3.5 text-right">Timestamp</TableHead>
                                        </TableRow>
                                    </TableHeader>

                                    <TableBody>
                                        {sales && sales.length > 0 ?
                                            sales.map((item) => (
                                                <TableRow key={item.id}
                                                          className="group hover:bg-slate-50 border-b border-slate-100 transition-colors">
                                                    <TableCell className="px-6 py-4">
                                                        <div className="flex items-center gap-3">
                                                            <div
                                                                className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center">
                                                                <TrendingUp className="w-4 h-4 text-blue-600"/>
                                                            </div>
                                                            <span
                                                                className="font-medium text-slate-900 group-hover:text-blue-700 transition-colors">{text(item.productName)}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="px-6 py-4 text-center">
                                                        <span
                                                            className="inline-flex items-center px-3 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                                                            {num(item.quantity)} units
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="px-6 py-4 text-center">
                                                        <span className="font-semibold text-emerald-700">{price(item.profit)}</span>
                                                    </TableCell>
                                                    <TableCell className="px-6 py-4 text-right">
                                                        <div className="flex flex-col items-end">
                                                            <span className="text-sm text-slate-700">{formatDate(item.createdAt)}</span>
                                                            <span className="text-xs text-slate-400">Verified Sale</span>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                            :
                                            <TableRow>
                                                <TableCell colSpan={4} className="py-16 text-center">
                                                    <div className="flex flex-col items-center gap-2 text-slate-500">
                                                        <div
                                                            className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center mb-1">
                                                            <Banknote className="w-6 h-6 text-slate-400"/>
                                                        </div>
                                                        <p className="text-sm font-medium text-slate-700">No Sales Records</p>
                                                        <p className="text-xs text-slate-500">Your sales data will appear here once processed</p>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        }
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
