import {useEffect, useCallback} from 'react';
import {Link} from 'react-router-dom';
import {Filter, ArrowRight, Database, Plus} from "lucide-react";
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
import {FIRST_PAGE, getQueryString} from '@/utils/PaginationUtils';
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
        queryParams,
        query: {isPending: isPageLoading, isFetching},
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

    return (
        <div className="bg-slate-50 min-h-screen">
            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-1.5">Stock Inventory</h1>
                        <p className="text-slate-500 font-medium">Manage and track your product stock levels and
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
                        className='lg:col-span-3 border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white lg:sticky lg:top-24'>
                        <form onSubmit={handleSubmit(handleFilter)}>
                            <CardHeader className="bg-slate-50 border-b border-slate-200 pb-4">
                                <CardTitle className="text-base font-semibold text-slate-900 flex items-center gap-2">
                                    <span className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-700">
                                        <Filter className="w-4 h-4"/>
                                    </span>
                                    Filter Stocks
                                </CardTitle>
                            </CardHeader>

                            <CardContent className="space-y-5 pt-5">
                                <InputError errors={errors} field={GLOBAL_ERROR}/>

                                {/* Product Name */}
                                <FormField label="Product Name" field="productName" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Input
                                        placeholder="Search by product..."
                                        className="h-10 rounded-lg border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                        {...register("productName")}
                                    />
                                </FormField>

                                {/* From Date */}
                                <FormField label="From Date" field="fromDate" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Input
                                        type="date"
                                        className="h-10 rounded-lg border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                        {...register("fromDate")}
                                    />
                                </FormField>

                                {/* To Date */}
                                <FormField label="To Date" field="toDate" errors={errors} labelClassName="text-xs font-medium text-slate-700">
                                    <Input
                                        type="date"
                                        className="h-10 rounded-lg border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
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
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                            <Table className="bg-white">
                                <TableHeader>
                                    <TableRow
                                        className="bg-slate-50 border-b border-slate-200 hover:bg-slate-50 transition-none">
                                        <TableHead
                                            className="text-xs font-medium text-slate-600 px-6 py-3.5">Total Cost</TableHead>
                                        <TableHead
                                            className="text-xs font-medium text-slate-600 px-6 py-3.5">Date &amp; Time</TableHead>
                                        <TableHead
                                            className="text-xs font-medium text-slate-600 px-6 py-3.5 text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody className={cn(isFetching && !isPageLoading && "opacity-60 transition-opacity")}>
                                    {isPageLoading ? (
                                        <TableSkeleton columns={3} rows={6} cellClassName="px-6 py-4"/>
                                    ) : stocks.length > 0 ?
                                        stocks.map((stock) => (
                                            <TableRow key={stock.id}
                                                      className="group hover:bg-slate-50 border-b border-slate-100 transition-colors cursor-pointer"
                                                      onClick={() => navigate(`/stocks/${stock.id}`)}>
                                                <TableCell className="px-6 py-4">
                                                    <span
                                                        className="font-semibold text-slate-900">{price(stock.totalCost)}</span>
                                                </TableCell>
                                                <TableCell className="px-6 py-4">
                                                    <span
                                                        className="text-sm text-slate-600">{formatDateAndTime(stock.createdAt)}</span>
                                                </TableCell>
                                                <TableCell className="px-6 py-4 text-right">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 font-medium text-xs gap-1"
                                                    >
                                                        Details <ArrowRight className="w-3.5 h-3.5"/>
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                        :
                                        <TableRow>
                                            <TableCell colSpan={3} className="py-16 text-center">
                                                <div className="flex flex-col items-center gap-2 text-slate-500">
                                                    <div
                                                        className="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center mb-1">
                                                        <Database className="w-5 h-5 text-slate-400"/>
                                                    </div>
                                                    <p className="text-sm font-medium text-slate-700">No stock entries found</p>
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

export default Stocks
