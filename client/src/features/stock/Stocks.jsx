import {useEffect, useCallback} from 'react';
import {Link} from 'react-router-dom';
import {Filter, ArrowRight, Database, Plus, RotateCcw} from "lucide-react";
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
} from "@/components/ui/table"
import {Input} from "@/components/ui/input";
import FormField from "@/components/common/FormField";
import {
    Card,
    CardContent,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import PaginationButton from '@/components/common/PaginationButton.jsx';
import TableSkeleton from '@/components/common/TableSkeleton';
import {cn} from '@/lib/utils';
import {formatDateAndTime} from '@/utils/DateUtils';
import {GLOBAL_ERROR, handleErrors} from '@/utils/ErrorUtils';
import {FIRST_PAGE} from '@/utils/PaginationUtils';
import EmptyState from "@/components/common/EmptyState";
import {Button} from '@/components/ui/button.jsx';
import InputError from "@/components/common/InputError";
import {PERMISSION} from "@/constants/auth.constants";
import {hasPermission} from "@/utils/AuthUtils";
import {useUserStore} from "@/store/useUserStore";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {useListPage} from "@/hooks/useListPage";
import { price } from "@/utils/DisplayUtils";
import {fetchStocks} from "./hooks/useStocks";

const stockFilterSchema = z.object({
    productName: z.string().optional(),
    fromDate: z.string().optional(),
    toDate: z.string().optional(),
});

const Stocks = () => {
    const {
        register,
        handleSubmit,
        reset,
        setError,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(stockFilterSchema),
        defaultValues: {
            productName: "",
            fromDate: "",
            toDate: "",
        },
    });

    const user = useUserStore((state) => state.user);
    const canManageStock = hasPermission(user, PERMISSION.SUPER_ADMIN_ACCESS);

    const {
        items: stocks,
        totalPages,
        filters,
        query: {isPending: isPageLoading, isFetching},
        updateQuery,
        navigate,
    } = useListPage({
        queryKey: (f) => queryKeys.stocks.list(f),
        queryFn: fetchStocks,
        extraFilters: (qp) => ({
            productName: qp.productName || "",
            fromDate: qp.fromDate || "",
            toDate: qp.toDate || "",
        }),
        errorMessage: "Failed to load stocks",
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

    return (
        <div className="bg-slate-50 min-h-screen">
            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-1">Stock Inventory</h1>
                        <p className="text-sm text-slate-500">Manage and track your product stock levels and
                            history</p>
                    </div>
                    {canManageStock && (
                        <Button asChild className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg h-10 px-4">
                            <Link to="/stocks/create">
                                <Plus className="w-4 h-4 mr-2"/>
                                Add Stock Batch
                            </Link>
                        </Button>
                    )}
                </div>

                <div className='grid lg:grid-cols-12 gap-6 items-start'>
                    {/* Filter Sidebar */}
                    <Card
                        className='lg:col-span-3 border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white lg:sticky lg:top-20'>
                        <form onSubmit={handleSubmit(handleFilter)}>
                            <CardHeader className="bg-white border-b border-slate-200 px-5 py-4">
                                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                                    <Filter className="w-4 h-4 text-slate-500"/>
                                    Filter Stocks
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
                                            className="text-xs font-medium text-slate-600 px-5 py-3.5">Total Cost</TableHead>
                                        <TableHead
                                            className="text-xs font-medium text-slate-600 px-5 py-3.5">Date &amp; Time</TableHead>
                                        <TableHead
                                            className="text-xs font-medium text-slate-600 px-5 py-3.5 text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody className={cn(isFetching && !isPageLoading && "opacity-60 transition-opacity")}>
                                    {isPageLoading ? (
                                        <TableSkeleton columns={3} rows={6} cellClassName="px-5 py-3.5"/>
                                    ) : stocks.length > 0 ?
                                        stocks.map((stock) => (
                                            <TableRow key={stock.id}
                                                      className="group hover:bg-slate-50 border-b border-slate-100 transition-colors cursor-pointer"
                                                      onClick={() => navigate(`/stocks/${stock.id}`)}>
                                                <TableCell className="px-5 py-3.5">
                                                    <span
                                                        className="font-semibold text-slate-900">{price(stock.totalCost)}</span>
                                                </TableCell>
                                                <TableCell className="px-5 py-3.5">
                                                    <span
                                                        className="text-sm text-slate-600">{formatDateAndTime(stock.createdAt)}</span>
                                                </TableCell>
                                                <TableCell className="px-5 py-3.5 text-right">
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            navigate(`/stocks/${stock.id}`);
                                                        }}
                                                        className="h-8 px-3 rounded-lg font-medium text-xs text-slate-700 border-slate-200 hover:bg-slate-50 gap-1"
                                                    >
                                                        Details <ArrowRight className="w-3.5 h-3.5"/>
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                        :
                                        <TableRow>
                                            <TableCell colSpan={3} className="py-16 text-center">
                                                <EmptyState
                                                    variant="inline"
                                                    icon={Database}
                                                    title="No stock entries found"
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

export default Stocks
