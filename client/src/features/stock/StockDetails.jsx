import {useEffect} from 'react';
import {useParams} from 'react-router-dom';
import {Package, Calendar, Banknote, Hash, Layers, AlertCircle} from "lucide-react";

import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import {Card, CardContent, CardHeader, CardTitle} from "@/components/ui/card"
import {Badge} from "@/components/ui/badge"
import {Separator} from "@/components/ui/separator"
import PageLoadingOverlay from '@/components/common/pageLoadingOverlay/PageLoadingOverlay.jsx';
import {formatDateAndTime} from '@/utils/DateUtils';
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from '@/common/toastify.js';
import {BackButton} from '@/components/common/BackButton';
import {cn} from '@/lib/utils';
import { text, num, price } from "@/utils/DisplayUtils";
import {useStockDetails} from "./hooks/useStocks";

const StockDetails = () => {
    const {id} = useParams();

    const {
        data: stock,
        isFetching: isPageLoading,
        isError,
        error
    } = useStockDetails(id);

    useEffect(() => {
        if (isError) {
            toastify(TOAST_TYPE.ERROR, "Failed to load stock details")
        }
    }, [error, isError]);

    if (isError && !stock) {
        return (
            <div className="min-h-screen bg-slate-50">
                <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-8 md:pt-4 md:pb-8 space-y-4">
                    <BackButton url="/stocks"/>
                    <Card className="border border-slate-200 shadow-sm rounded-xl bg-white p-8 text-center space-y-3">
                        <div className="w-14 h-14 mx-auto rounded-full bg-red-50 text-red-500 flex items-center justify-center">
                            <AlertCircle className="w-7 h-7"/>
                        </div>
                        <h2 className="text-lg font-semibold text-slate-900">Unable to load stock receipt</h2>
                        <p className="text-sm text-slate-500 font-medium">
                            The stock record could not be retrieved or does not exist.
                        </p>
                    </Card>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen">
            {isPageLoading && <PageLoadingOverlay/>}

            <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-8 md:pt-4 md:pb-8">
                {/* Header with Back Button */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
                    <div className="space-y-3">
                        <BackButton url="/stocks"/>

                        <div>
                            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight leading-tight flex flex-wrap items-center gap-3 sm:gap-4">
                                Stock Receipt
                                <Badge
                                    className="bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-md text-xs font-medium">
                                    #{id}
                                </Badge>
                            </h1>
                            <p className="text-slate-500 font-medium mt-2">Detailed breakdown of stock items and costs
                                for this entry</p>
                        </div>
                    </div>
                </div>

                {/* Summary Section */}
                <div className="grid md:grid-cols-3 gap-8 mb-12">
                    <Card className="border-slate-100 border border-slate-200 shadow-sm rounded-xl bg-white overflow-hidden">
                        <CardHeader className="bg-slate-50/50 border-b border-slate-50 pb-4 pt-6 px-8">
                            <CardTitle
                                className="text-xs font-medium text-slate-500 flex items-center gap-2">
                                <Banknote className="w-3.5 h-3.5"/> Total Investment
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-6 px-8 pb-8">
                            <div className="flex items-baseline gap-1">
                                <span className="text-2xl font-semibold text-slate-900 tracking-tight">
                                    {price(stock?.totalCost)}
                                </span>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-slate-100 border border-slate-200 shadow-sm rounded-xl bg-white overflow-hidden">
                        <CardHeader className="bg-slate-50/50 border-b border-slate-50 pb-4 pt-6 px-8">
                            <CardTitle
                                className="text-xs font-medium text-slate-500 flex items-center gap-2">
                                <Calendar className="w-3.5 h-3.5"/> Entry Date
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-6 px-8 pb-8">
                            <p className="text-lg font-semibold text-slate-900 leading-tight">
                                {stock?.createdAt ? formatDateAndTime(stock.createdAt) : 'N/A'}
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="border-slate-100 border border-slate-200 shadow-sm rounded-xl bg-white overflow-hidden">
                        <CardHeader className="bg-slate-50/50 border-b border-slate-50 pb-4 pt-6 px-8">
                            <CardTitle
                                className="text-xs font-medium text-slate-500 flex items-center gap-2">
                                <Package className="w-3.5 h-3.5"/> Total Items
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-6 px-8 pb-8">
                            <p className="text-2xl font-semibold text-slate-900 tracking-tight">
                                {stock?.items?.length || 0}
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Items Table */}
                <div
                    className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden mb-8">
                    <div className="px-10 py-8 border-b border-slate-50 flex items-center justify-between">
                        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2.5">
                            <Layers className="w-6 h-6 text-blue-600"/>
                            Stock Items
                        </h2>
                    </div>

                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow
                                    className="bg-slate-50/50 border-b border-slate-50 hover:bg-slate-50/50 transition-none">
                                    <TableHead
                                        className="text-xs font-medium text-slate-600 text-slate-400 px-10 py-5">
                                        <div className="flex items-center gap-2"><Hash className="w-3 h-3"/> Item ID
                                        </div>
                                    </TableHead>
                                    <TableHead
                                        className="text-xs font-medium text-slate-600 px-6 py-3.5">Product
                                        Name</TableHead>
                                    <TableHead
                                        className="text-xs font-medium text-slate-600 px-6 py-3.5 text-center">Initial
                                        Qty</TableHead>
                                    <TableHead
                                        className="text-xs font-medium text-slate-600 px-6 py-3.5 text-center">Remaining</TableHead>
                                    <TableHead
                                        className="text-xs font-medium text-slate-600 px-6 py-3.5">Unit
                                        Price</TableHead>
                                    <TableHead
                                        className="text-xs font-medium text-slate-600 px-6 py-3.5 text-right">Subtotal</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {stock?.items?.map((item) => (
                                    <TableRow key={item.id}
                                              className="group border-b border-slate-50/50 hover:bg-slate-50/30 transition-colors">
                                        <TableCell className="px-10 py-6">
                                            <span
                                                className="text-sm text-slate-500 group-hover:text-blue-600 transition-colors">#{item.id}</span>
                                        </TableCell>
                                        <TableCell className="px-10 py-6">
                                            <div className="flex flex-col">
                                                <span
                                                    className="font-medium text-slate-900 group-hover:text-blue-700 transition-colors">{text(item.productName)}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-10 py-6 text-center">
                                            <span
                                                className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-slate-100 font-medium text-slate-700 text-sm">
                                                {num(item.quantity)}
                                            </span>
                                        </TableCell>
                                        <TableCell className="px-10 py-6 text-center">
                                            <Badge
                                                className={cn(
                                                    "px-2.5 py-1 rounded-md text-xs font-medium",
                                                    item.remaining > 0
                                                        ? "bg-emerald-50 text-emerald-700"
                                                        : "bg-rose-50 text-rose-700"
                                                )}>
                                                {num(item.remaining)} Left
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="px-10 py-6">
                                            <div className="flex items-center gap-1 text-slate-700">
                                                <span>{price(item.purchasePrice)}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-10 py-6 text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <span
                                                    className="text-base font-semibold text-slate-900">{price(item.subtotal)}</span>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </div>

                <Separator className="mb-12 opacity-50"/>

                <div className="flex items-center justify-center">
                    <p className="text-xs text-slate-400">End of Stock Receipt</p>
                </div>
            </div>
        </div>
    )
}

export default StockDetails
