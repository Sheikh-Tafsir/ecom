import {useEffect, useCallback} from 'react';
import {Filter, Layers} from "lucide-react";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {z} from "zod";

import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table.jsx"
import {
    Card,
    CardContent,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {Input} from "@/components/ui/input";
import FormField from "@/components/common/FormField";
import {Button} from '@/components/ui/button.jsx';
import PaginationButton from '@/components/common/PaginationButton.jsx';
import TableSkeleton from '@/components/common/TableSkeleton';
import {formatDate} from '@/utils/DateUtils';
import {GLOBAL_ERROR, handleErrors} from '@/utils/ErrorUtils';
import {FIRST_PAGE, getQueryString} from '@/utils/PaginationUtils';
import InputError from "@/components/common/InputError";
import {cn} from "@/lib/utils";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {useListPage} from "@/hooks/useListPage";
import { price, text } from "@/utils/DisplayUtils";
import {fetchStockItems} from "./hooks/useStocks";

const stockItemFilterSchema = z.object({
    productName: z.string().optional(),
    fromDate: z.string().optional(),
    toDate: z.string().optional(),
});

const StockItems = () => {
    const {
        register,
        handleSubmit,
        reset,
        setError,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(stockItemFilterSchema),
        defaultValues: {
            productName: "",
            fromDate: "",
            toDate: "",
        },
    });

    const {
        items: stockItems,
        totalPages,
        filters,
        queryParams,
        query: {isPending: isItemsPending, isFetching: isItemsFetching},
        navigate,
    } = useListPage({
        queryKey: (f) => queryKeys.stockItems.list(f),
        queryFn: fetchStockItems,
        allowedSortFields: ["id", "quantity", "purchasePrice", "remaining"],
        extraFilters: (qp) => ({
            productName: qp.productName || "",
            fromDate: qp.fromDate || "",
            toDate: qp.toDate || "",
        }),
        errorMessage: "Failed to load stock items",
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

    const showItemsSkeleton = isItemsPending || (isItemsFetching && stockItems.length === 0);

    return (
        <div className="bg-slate-50 min-h-screen">

            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-1.5">Detailed Stock
                            Inventory</h1>
                        <p className="text-slate-500 font-medium">Granular view of item-level stock purchases and
                            remaining quantities</p>
                    </div>
                </div>

                <div className='grid lg:grid-cols-12 gap-6 items-start'>
                    {/* Filter Sidebar */}
                    <Card
                        className='lg:col-span-3 border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white lg:sticky lg:top-24'>
                        <form onSubmit={handleSubmit(handleFilter)}>
                            <CardHeader className="bg-slate-100 border-b border-slate-100 pb-4">
                                <CardTitle className="text-base font-semibold text-slate-900 flex items-center gap-2">
                                    <span className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-700">
                                        <Filter className="w-4 h-4"/>
                                    </span>
                                    Filter Items
                                </CardTitle>
                            </CardHeader>

                            <CardContent className="space-y-6 pt-6">
                                <InputError errors={errors} field={GLOBAL_ERROR}/>

                                {/* Product Name */}
                                <FormField label="Product Name" field="productName" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Input
                                        placeholder="Search by product..."
                                        className="h-11 rounded-lg border-slate-200 focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all"
                                        {...register("productName")}
                                    />
                                </FormField>

                                {/* From Date */}
                                <FormField label="From Date" field="fromDate" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Input
                                        type="date"
                                        className="h-11 rounded-lg border-slate-200 focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all"
                                        {...register("fromDate")}
                                    />
                                </FormField>

                                {/* To Date */}
                                <FormField label="To Date" field="toDate" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Input
                                        type="date"
                                        className="h-11 rounded-lg border-slate-200 focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all"
                                        {...register("toDate")}
                                    />
                                </FormField>
                            </CardContent>

                            <CardFooter className="pt-2">
                                <Button
                                    type="submit"
                                    className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors"
                                >
                                    Apply Filters
                                </Button>
                            </CardFooter>
                        </form>
                    </Card>

                    <div className='lg:col-span-9 min-w-0 space-y-6'>
                        <div className="bg-white rounded-lg border border-slate-100 shadow-sm overflow-hidden">
                            <Table className="bg-white">
                                <TableHeader>
                                    <TableRow
                                        className="bg-slate-100 border-b border-slate-100 hover:bg-slate-50/50 transition-none">
                                        <TableHead
                                            className="text-xs font-medium text-slate-600 px-6 py-3.5">Item
                                            Details</TableHead>
                                        <TableHead
                                            className="text-xs font-medium text-slate-600 px-6 py-3.5">Financials</TableHead>
                                        <TableHead
                                            className="text-xs font-medium text-slate-600 px-6 py-3.5">Inventory</TableHead>
                                        <TableHead
                                            className="text-xs font-medium text-slate-600 px-6 py-3.5 text-right">Date</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody className={cn(isItemsFetching && stockItems.length > 0 && "opacity-60 transition-opacity")}>
                                    {showItemsSkeleton ? (
                                        <TableSkeleton columns={4} rows={6} cellClassName="px-6 py-4"/>
                                    ) : stockItems.length > 0 ?
                                        stockItems.map((stockItem) => (
                                            <TableRow key={stockItem.id}
                                                      className="group hover:bg-slate-50/50 border-b border-slate-50 transition-colors">
                                                <TableCell className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div
                                                            className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-xs font-medium text-slate-600">
                                                            #{stockItem.id}
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span
                                                                className="font-medium text-slate-900">{text(stockItem.productName)}</span>
                                                            <span
                                                                className="text-xs text-slate-500">Purchase Entry</span>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-6 py-4">
                                                    <div className="flex flex-col">
                                                        <span
                                                            className="font-semibold text-slate-900">{price(stockItem.purchasePrice)} / unit</span>
                                                        <span
                                                            className="text-xs text-slate-500">Total: {price(stockItem.subtotal)}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <span
                                                            className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                                                            Qty: {stockItem.quantity}
                                                        </span>
                                                        <span className={cn(
                                                            "inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium",
                                                            stockItem.remaining <= 5 ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"
                                                        )}>
                                                            Rem: {stockItem.remaining}
                                                        </span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-6 py-4 text-right">
                                                    <span
                                                        className="text-xs font-semibold text-slate-500">{formatDate(stockItem.createdAt)}</span>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                        :
                                        <TableRow>
                                            <TableCell colSpan={4} className="py-20 text-center">
                                                <div className="flex flex-col items-center gap-2 opacity-40">
                                                    <div
                                                        className="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center mb-1">
                                                        <Layers className="w-5 h-5 text-slate-400"/>
                                                    </div>
                                                    <p className="text-sm font-medium text-slate-700">No stock items found</p>
                                                    <p className="text-xs text-slate-500">Try adjusting your filters</p>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    }
                                </TableBody>
                            </Table>
                        </div>

                        <PaginationButton totalPages={totalPages}/>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default StockItems
