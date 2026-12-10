import {useEffect, useCallback} from 'react';
import {Filter, Layers, RotateCcw} from "lucide-react";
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
import {FIRST_PAGE} from '@/utils/PaginationUtils';
import InputError from "@/components/common/InputError";
import StatusBadge from "@/components/common/StatusBadge";
import EmptyState from "@/components/common/EmptyState";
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
        query: {isPending: isItemsPending, isFetching: isItemsFetching},
        updateQuery,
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
            updateQuery({
                productName: data.productName?.trim() || "",
                fromDate: data.fromDate || "",
                toDate: data.toDate || "",
                page: FIRST_PAGE,
            });
        },
        [updateQuery]
    );

    const handleResetFilters = useCallback(() => {
        reset({productName: "", fromDate: "", toDate: ""});
        updateQuery({
            productName: "",
            fromDate: "",
            toDate: "",
            page: FIRST_PAGE,
        });
    }, [reset, updateQuery]);

    const hasActiveFilters = Boolean(productName || fromDate || toDate);
    const showItemsSkeleton = isItemsPending || (isItemsFetching && stockItems.length === 0);

    return (
        <div className="bg-slate-50 min-h-screen">

            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-1">Detailed Stock
                            Inventory</h1>
                        <p className="text-sm text-slate-500">Granular view of item-level stock purchases and
                            remaining quantities</p>
                    </div>
                </div>

                <div className='grid lg:grid-cols-12 gap-6 items-start'>
                    {/* Filter Sidebar */}
                    <Card
                        className='lg:col-span-3 border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white lg:sticky lg:top-20'>
                        <form onSubmit={handleSubmit(handleFilter)}>
                            <CardHeader className="bg-white border-b border-slate-200 px-5 py-4">
                                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                                    <Filter className="w-4 h-4 text-slate-500"/>
                                    Filter Items
                                </CardTitle>
                            </CardHeader>

                            <CardContent className="space-y-4 p-5">
                                <InputError errors={errors} field={GLOBAL_ERROR}/>

                                {/* Product Name */}
                                <FormField label="Product Name" field="productName" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Input
                                        id="productName"
                                        placeholder="Search by product..."
                                        aria-invalid={Boolean(errors.productName)}
                                        className="h-10 rounded-lg border-slate-200"
                                        {...register("productName")}
                                    />
                                </FormField>

                                {/* From Date */}
                                <FormField label="From Date" field="fromDate" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Input
                                        id="fromDate"
                                        type="date"
                                        aria-invalid={Boolean(errors.fromDate)}
                                        className="h-10 rounded-lg border-slate-200"
                                        {...register("fromDate")}
                                    />
                                </FormField>

                                {/* To Date */}
                                <FormField label="To Date" field="toDate" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Input
                                        id="toDate"
                                        type="date"
                                        aria-invalid={Boolean(errors.toDate)}
                                        className="h-10 rounded-lg border-slate-200"
                                        {...register("toDate")}
                                    />
                                </FormField>
                            </CardContent>

                            <CardFooter className="px-5 pb-5 pt-0 flex flex-col gap-2">
                                <Button
                                    type="submit"
                                    className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors"
                                >
                                    Apply Filters
                                </Button>
                                {hasActiveFilters && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={handleResetFilters}
                                        className="w-full h-10 rounded-lg border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium"
                                    >
                                        <RotateCcw className="w-3.5 h-3.5 mr-1.5"/>
                                        Reset Filters
                                    </Button>
                                )}
                            </CardFooter>
                        </form>
                    </Card>

                    <div className='lg:col-span-9 min-w-0 space-y-6'>
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                            <Table className="bg-white">
                                <TableHeader>
                                    <TableRow
                                        className="bg-slate-50 border-b border-slate-200 hover:bg-slate-50 transition-none">
                                        <TableHead
                                            className="text-xs font-medium text-slate-600 px-5 py-3.5">Item
                                            Details</TableHead>
                                        <TableHead
                                            className="text-xs font-medium text-slate-600 px-5 py-3.5">Financials</TableHead>
                                        <TableHead
                                            className="text-xs font-medium text-slate-600 px-5 py-3.5">Inventory</TableHead>
                                        <TableHead
                                            className="text-xs font-medium text-slate-600 px-5 py-3.5 text-right">Date</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody className={cn(isItemsFetching && stockItems.length > 0 && "opacity-60 transition-opacity")}>
                                    {showItemsSkeleton ? (
                                        <TableSkeleton columns={4} rows={6} cellClassName="px-5 py-3.5"/>
                                    ) : stockItems.length > 0 ?
                                        stockItems.map((stockItem, index) => (
                                            <TableRow key={stockItem.id}
                                                      className="group hover:bg-slate-50 border-b border-slate-100 transition-colors">
                                                <TableCell className="px-5 py-3.5">
                                                    <div className="flex items-center gap-3">
                                                        <div
                                                            className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-xs font-medium text-slate-600 shrink-0">
                                                            #{index + 1}
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span
                                                                className="font-medium text-slate-900">{text(stockItem.productName)}</span>
                                                            <span
                                                                className="text-xs text-slate-500">Purchase Entry</span>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-5 py-3.5">
                                                    <div className="flex flex-col">
                                                        <span
                                                            className="font-semibold text-slate-900">{price(stockItem.purchasePrice)} / unit</span>
                                                        <span
                                                            className="text-xs text-slate-500">Total: {price(stockItem.subtotal)}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-5 py-3.5">
                                                    <div className="flex items-center gap-2">
                                                        <StatusBadge variant="slateDark">
                                                            Qty: {stockItem.quantity}
                                                        </StatusBadge>
                                                        <StatusBadge variant={stockItem.remaining <= 5 ? "red" : "emerald"}>
                                                            Rem: {stockItem.remaining}
                                                        </StatusBadge>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-5 py-3.5 text-right">
                                                    <span
                                                        className="text-xs font-semibold text-slate-500">{formatDate(stockItem.createdAt)}</span>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                        :
                                        <TableRow>
                                            <TableCell colSpan={4} className="py-16 text-center">
                                                <EmptyState
                                                    variant="inline"
                                                    icon={Layers}
                                                    title="No stock items found"
                                                    description="Try adjusting your filters"
                                                />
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
