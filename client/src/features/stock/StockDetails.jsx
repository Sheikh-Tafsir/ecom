import {useEffect, useMemo, useState} from 'react';
import {useParams} from 'react-router-dom';
import {
    AlertCircle,
    Banknote,
    Calendar,
    Hash,
    Layers,
    Package,
    Pencil,
    Plus,
    RotateCcw,
    Save,
    Trash2,
    X,
} from "lucide-react";

import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {Card, CardContent, CardHeader, CardTitle} from "@/components/ui/card";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Separator} from "@/components/ui/separator";
import {Skeleton} from "@/components/ui/skeleton";
import TableSkeleton from "@/components/common/TableSkeleton";
import {AlertAction} from "@/components/common/AlertAction";
import {BackButton} from "@/components/common/BackButton";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import StatusBadge from "@/components/common/StatusBadge";
import {formatDateAndTime} from "@/utils/DateUtils";
import {ALERT_TYPE, TOAST_TYPE} from "@/constants/app.constants";
import {PERMISSION} from "@/constants/auth.constants";
import {hasPermission} from "@/utils/AuthUtils";
import {useUserStore} from "@/store/useUserStore";
import {toastify} from "@/common/toastify.js";
import {cn} from "@/lib/utils";
import {text, num, price} from "@/utils/DisplayUtils";
import AddStockItemDialog from "./components/AddStockItemDialog";
import EditStockItemDialog from "./components/EditStockItemDialog";
import {
    useDeleteStock,
    useRemoveStockItem,
    useStockDetails,
    useUpdateStock,
} from "./hooks/useStocks";

const getBatchRowConsumed = (item) =>
    Math.max(0, (item?.quantity || 0) - (item?.remaining ?? item?.quantity ?? 0));

const buildBatchDrafts = (items = []) => {
    const next = {};
    items.forEach((item) => {
        next[item.id] = {
            quantity: String(item.quantity ?? 1),
            purchasePrice: String(item.purchasePrice ?? 0),
            removed: false,
        };
    });
    return next;
};

const StockDetails = () => {
    const {id} = useParams();
    const user = useUserStore((state) => state.user);
    const canManageStock = hasPermission(user, PERMISSION.SUPER_ADMIN_ACCESS);

    const {
        data: stock,
        isPending,
        isFetching,
        isError,
    } = useStockDetails(id);

    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [isBatchEditing, setIsBatchEditing] = useState(false);
    const [batchDrafts, setBatchDrafts] = useState({});
    const [batchError, setBatchError] = useState("");

    const updateStockMutation = useUpdateStock(id, {
        onSuccess: () => {
            setIsBatchEditing(false);
            setBatchError("");
        },
    });
    const removeItemMutation = useRemoveStockItem(id);
    const deleteStockMutation = useDeleteStock();

    useEffect(() => {
        if (isError) {
            toastify(TOAST_TYPE.ERROR, "Failed to load stock details");
        }
    }, [isError]);

    const items = useMemo(() => stock?.items || [], [stock?.items]);
    const existingProductIds = useMemo(
        () => items.map((item) => item.productId).filter(Boolean),
        [items]
    );

    const startBatchEdit = () => {
        setBatchDrafts(buildBatchDrafts(items));
        setBatchError("");
        setIsBatchEditing(true);
    };

    const cancelBatchEdit = () => {
        setIsBatchEditing(false);
        setBatchError("");
    };

    const updateBatchDraftField = (itemId, field, value) => {
        setBatchError("");
        setBatchDrafts((prev) => ({
            ...prev,
            [itemId]: {
                ...prev[itemId],
                [field]: value,
            },
        }));
    };

    const toggleBatchItemRemoval = (itemId) => {
        setBatchError("");
        setBatchDrafts((prev) => ({
            ...prev,
            [itemId]: {
                ...prev[itemId],
                removed: !prev[itemId]?.removed,
            },
        }));
    };

    const projectedBatchTotal = useMemo(() => {
        if (!isBatchEditing) {
            return stock?.totalCost ?? 0;
        }
        return items.reduce((sum, item) => {
            const draft = batchDrafts[item.id];
            if (!draft || draft.removed) {
                return sum;
            }
            const qty = Number(draft.quantity);
            const cost = Number(draft.purchasePrice);
            if (!Number.isFinite(qty) || !Number.isFinite(cost)) {
                return sum;
            }
            return sum + qty * cost;
        }, 0);
    }, [isBatchEditing, items, batchDrafts, stock?.totalCost]);

    const handleSaveBatch = () => {
        const payload = [];

        for (const item of items) {
            const draft = batchDrafts[item.id];
            if (!draft || draft.removed) {
                continue;
            }

            const consumed = getBatchRowConsumed(item);
            const minQty = Math.max(1, consumed);
            const qty = Number(draft.quantity);
            const unitCost = Number(draft.purchasePrice);

            if (!Number.isInteger(qty) || qty < minQty) {
                setBatchError(
                    `${text(item.productName)}: quantity must be a whole number of at least ${minQty} (${consumed} already sold).`
                );
                return;
            }

            if (!Number.isFinite(unitCost) || unitCost < 0) {
                setBatchError(`${text(item.productName)}: unit price cannot be negative.`);
                return;
            }

            payload.push({
                id: item.id,
                quantity: qty,
                purchasePrice: unitCost,
            });
        }

        if (payload.length === 0) {
            setBatchError("Keep at least one item in the batch, or use Delete to remove the entire batch.");
            return;
        }

        setBatchError("");
        updateStockMutation.mutate(payload);
    };

    if (isError && !stock) {
        return (
            <div className="min-h-screen bg-slate-50">
                <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-8 md:pt-4 md:pb-8 space-y-4">
                    <BackButton url="/stocks" label="Back to Stock List"/>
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

    const showActionsColumn = canManageStock;
    const tableColumnCount = showActionsColumn ? 7 : 6;

    return (
        <div className="bg-slate-50 min-h-screen">
            <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-8 md:pt-4 md:pb-8">
                {/* Header with Back Button & Actions */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                    <div className="space-y-3">
                        <BackButton url="/stocks" label="Back to Stock List"/>

                        <div>
                            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight leading-tight flex flex-wrap items-center gap-3">
                                Stock Receipt
                                {stock?.createdAt && (
                                    <StatusBadge variant="blueSoft">
                                        {formatDateAndTime(stock.createdAt)}
                                    </StatusBadge>
                                )}
                            </h1>
                            <p className="text-sm text-slate-500 mt-1">
                                Detailed breakdown of stock items and costs for this batch
                            </p>
                        </div>
                    </div>

                    {canManageStock && stock && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isBatchEditing}
                                onClick={() => setIsAddDialogOpen(true)}
                                className="px-3.5 border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            >
                                <Plus className="w-4 h-4 mr-1.5"/>
                                Add Item
                            </Button>

                            {!isBatchEditing ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={items.length === 0}
                                    onClick={startBatchEdit}
                                    className="px-3.5 border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                >
                                    <Pencil className="w-4 h-4 mr-1.5"/>
                                    Edit Batch
                                </Button>
                            ) : (
                                <>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={cancelBatchEdit}
                                        disabled={updateStockMutation.isPending}
                                        className="px-3.5"
                                    >
                                        <X className="w-4 h-4 mr-1.5"/>
                                        Cancel
                                    </Button>
                                    {updateStockMutation.isPending ? (
                                        <ButtonLoading size="sm" className="px-4"/>
                                    ) : (
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={handleSaveBatch}
                                            className="px-4"
                                        >
                                            <Save className="w-4 h-4 mr-1.5"/>
                                            Save Batch
                                        </Button>
                                    )}
                                </>
                            )}

                            <AlertAction
                                type={ALERT_TYPE.DELETE}
                                icon={false}
                                title="Delete stock batch?"
                                triggerLabel="Delete Batch"
                                confirmLabel="Delete Batch"
                                css="h-9 px-3.5"
                                description="Delete this entire stock batch? Remaining quantities from all items will be subtracted from product inventory."
                                onConfirm={() => deleteStockMutation.mutate(id)}
                            />
                        </div>
                    )}
                </div>

                {/* Summary Section */}
                <div className="grid md:grid-cols-3 gap-6 mb-8">
                    <Card className="border border-slate-200 shadow-sm rounded-xl bg-white overflow-hidden">
                        <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3 pt-4 px-6">
                            <CardTitle className="text-xs font-medium text-slate-500 flex items-center gap-2">
                                <Banknote className="w-3.5 h-3.5"/>
                                {isBatchEditing ? "Projected Investment" : "Total Investment"}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4 px-6 pb-5">
                            {isPending ? (
                                <Skeleton className="h-8 w-28"/>
                            ) : (
                                <span className="text-2xl font-semibold text-slate-900 tracking-tight">
                                    {price(projectedBatchTotal)}
                                </span>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="border border-slate-200 shadow-sm rounded-xl bg-white overflow-hidden">
                        <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3 pt-4 px-6">
                            <CardTitle className="text-xs font-medium text-slate-500 flex items-center gap-2">
                                <Calendar className="w-3.5 h-3.5"/> Entry Date
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4 px-6 pb-5">
                            {isPending ? (
                                <Skeleton className="h-6 w-40"/>
                            ) : (
                                <p className="text-base font-semibold text-slate-900 leading-tight">
                                    {stock?.createdAt ? formatDateAndTime(stock.createdAt) : "N/A"}
                                </p>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="border border-slate-200 shadow-sm rounded-xl bg-white overflow-hidden">
                        <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3 pt-4 px-6">
                            <CardTitle className="text-xs font-medium text-slate-500 flex items-center gap-2">
                                <Package className="w-3.5 h-3.5"/> Total Items
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4 px-6 pb-5">
                            {isPending ? (
                                <Skeleton className="h-8 w-14"/>
                            ) : (
                                <p className="text-2xl font-semibold text-slate-900 tracking-tight">
                                    {items.length}
                                </p>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Items Table */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden mb-8">
                    <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                            <Layers className="w-5 h-5 text-blue-600"/>
                            Stock Items
                        </h2>
                        {isBatchEditing && (
                            <span className="text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md">
                                Batch edit mode — update quantities, costs, or mark rows to remove
                            </span>
                        )}
                    </div>

                    {batchError && (
                        <div className="mx-6 mt-4 rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-700">
                            {batchError}
                        </div>
                    )}

                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50 border-b border-slate-200 hover:bg-slate-50 transition-none">
                                    <TableHead className="text-xs font-medium text-slate-600 px-6 py-3.5">
                                        <div className="flex items-center gap-1.5">
                                            <Hash className="w-3 h-3"/> Item
                                        </div>
                                    </TableHead>
                                    <TableHead className="text-xs font-medium text-slate-600 px-6 py-3.5">
                                        Product Name
                                    </TableHead>
                                    <TableHead className="text-xs font-medium text-slate-600 px-6 py-3.5 text-center">
                                        Initial Qty
                                    </TableHead>
                                    <TableHead className="text-xs font-medium text-slate-600 px-6 py-3.5 text-center">
                                        Remaining
                                    </TableHead>
                                    <TableHead className="text-xs font-medium text-slate-600 px-6 py-3.5">
                                        Unit Price
                                    </TableHead>
                                    <TableHead className="text-xs font-medium text-slate-600 px-6 py-3.5 text-right">
                                        Subtotal
                                    </TableHead>
                                    {showActionsColumn && (
                                        <TableHead className="text-xs font-medium text-slate-600 px-6 py-3.5 text-right">
                                            Actions
                                        </TableHead>
                                    )}
                                </TableRow>
                            </TableHeader>
                            <TableBody className={cn(isFetching && !isPending && "opacity-60 transition-opacity")}>
                                {isPending ? (
                                    <TableSkeleton columns={tableColumnCount} rows={5} cellClassName="px-6 py-4"/>
                                ) : items.length > 0 ? (
                                    items.map((item, idx) => {
                                        const draft = batchDrafts[item.id];
                                        const isRemoved = Boolean(isBatchEditing && draft?.removed);
                                        const consumed = getBatchRowConsumed(item);
                                        const minQty = Math.max(1, consumed);
                                        const displayQty = isBatchEditing && draft ? Number(draft.quantity || 0) : item.quantity;
                                        const displayPrice = isBatchEditing && draft ? Number(draft.purchasePrice || 0) : item.purchasePrice;
                                        const displayRemaining = isBatchEditing
                                            ? isRemoved
                                                ? 0
                                                : Math.max(0, displayQty - consumed)
                                            : item.remaining;
                                        const displaySubtotal = isRemoved
                                            ? 0
                                            : isBatchEditing
                                                ? displayQty * displayPrice
                                                : item.subtotal;

                                        return (
                                            <TableRow
                                                key={item.id}
                                                className={cn(
                                                    "group border-b border-slate-100 hover:bg-slate-50/60 transition-colors",
                                                    isRemoved && "bg-red-50/40 opacity-60"
                                                )}
                                            >
                                                <TableCell className="px-6 py-4">
                                                    <span className="text-xs font-medium text-slate-600">
                                                        #{idx + 1}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="px-6 py-4">
                                                    <div className="flex flex-col">
                                                        <span className={cn(
                                                            "font-medium text-slate-900",
                                                            isRemoved && "line-through text-slate-500"
                                                        )}>
                                                            {text(item.productName)}
                                                        </span>
                                                        {consumed > 0 && isBatchEditing && (
                                                            <span className="text-xs text-slate-500">
                                                                {num(consumed)} sold &bull; min qty {num(minQty)}
                                                            </span>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-6 py-4 text-center">
                                                    {isBatchEditing && !isRemoved ? (
                                                        <Input
                                                            type="number"
                                                            min={minQty}
                                                            step={1}
                                                            aria-label={`Quantity for ${text(item.productName)}`}
                                                            value={draft?.quantity ?? ""}
                                                            onChange={(e) => updateBatchDraftField(item.id, "quantity", e.target.value)}
                                                            className="w-24 mx-auto text-center h-9"
                                                        />
                                                    ) : (
                                                        <span className="inline-flex items-center justify-center min-w-9 h-9 px-2.5 rounded-lg bg-slate-100 font-medium text-slate-700 text-sm">
                                                            {num(item.quantity)}
                                                        </span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="px-6 py-4 text-center">
                                                    <StatusBadge variant={displayRemaining > 0 ? "emerald" : "rose"}>
                                                        {num(displayRemaining)} Left
                                                    </StatusBadge>
                                                </TableCell>
                                                <TableCell className="px-6 py-4">
                                                    {isBatchEditing && !isRemoved ? (
                                                        <Input
                                                            type="number"
                                                            min={0}
                                                            step="0.01"
                                                            aria-label={`Unit price for ${text(item.productName)}`}
                                                            value={draft?.purchasePrice ?? ""}
                                                            onChange={(e) => updateBatchDraftField(item.id, "purchasePrice", e.target.value)}
                                                            className="w-28 h-9"
                                                        />
                                                    ) : (
                                                        <span className="text-slate-700">
                                                            {price(item.purchasePrice)}
                                                        </span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="px-6 py-4 text-right">
                                                    <span className="text-sm font-semibold text-slate-900">
                                                        {price(displaySubtotal)}
                                                    </span>
                                                </TableCell>
                                                {showActionsColumn && (
                                                    <TableCell className="px-6 py-4 text-right">
                                                        {isBatchEditing ? (
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() => toggleBatchItemRemoval(item.id)}
                                                                className={cn(
                                                                    "h-8 px-2.5 text-xs",
                                                                    isRemoved
                                                                        ? "text-slate-700 border-slate-300"
                                                                        : "text-red-600 border-red-200 hover:bg-red-50"
                                                                )}
                                                            >
                                                                {isRemoved ? (
                                                                    <>
                                                                        <RotateCcw className="w-3.5 h-3.5 mr-1"/>
                                                                        Keep
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <Trash2 className="w-3.5 h-3.5 mr-1"/>
                                                                        Remove
                                                                    </>
                                                                )}
                                                            </Button>
                                                        ) : (
                                                            <div className="flex items-center justify-end gap-2">
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="icon-sm"
                                                                    aria-label={`Edit ${text(item.productName)}`}
                                                                    onClick={() => setEditingItem(item)}
                                                                    className="border-slate-200 text-slate-700 hover:text-blue-600 hover:bg-blue-50"
                                                                >
                                                                    <Pencil className="w-4 h-4"/>
                                                                </Button>
                                                                <AlertAction
                                                                    type={ALERT_TYPE.DELETE}
                                                                    icon={true}
                                                                    title="Remove stock item?"
                                                                    confirmLabel="Remove"
                                                                    description={`Remove "${text(item.productName)}" from this stock batch? Its remaining quantity (${num(item.remaining)}) will be subtracted from product stock.`}
                                                                    onConfirm={() => removeItemMutation.mutate(item.id)}
                                                                />
                                                            </div>
                                                        )}
                                                    </TableCell>
                                                )}
                                            </TableRow>
                                        );
                                    })
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={tableColumnCount} className="py-12 text-center text-sm text-slate-500">
                                            No items in this stock batch yet.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </div>

                <Separator className="mb-8 opacity-50"/>

                <div className="flex items-center justify-center">
                    <p className="text-xs text-slate-400">End of Stock Receipt</p>
                </div>
            </div>

            {canManageStock && (
                <>
                    <AddStockItemDialog
                        stockId={id}
                        open={isAddDialogOpen}
                        onOpenChange={setIsAddDialogOpen}
                        existingProductIds={existingProductIds}
                    />
                    <EditStockItemDialog
                        stockId={id}
                        item={editingItem}
                        onOpenChange={(open) => {
                            if (!open) setEditingItem(null);
                        }}
                    />
                </>
            )}
        </div>
    );
};

export default StockDetails;
