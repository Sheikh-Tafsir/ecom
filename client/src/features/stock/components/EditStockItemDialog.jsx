import {useEffect, useMemo} from "react";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {z} from "zod";

import {Button} from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {Input} from "@/components/ui/input";
import FormField from "@/components/common/FormField";
import InputError from "@/components/common/InputError";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import {num, price, text} from "@/utils/DisplayUtils";
import {useUpdateStockItem} from "../hooks/useStocks";

/**
 * Modal dialog allowing super admins to adjust quantity and unit cost of a single stock batch item.
 */
export default function EditStockItemDialog({stockId, item, onOpenChange}) {
    const open = Boolean(item);
    const consumed = Math.max(0, (item?.quantity || 0) - (item?.remaining ?? item?.quantity ?? 0));
    const minQuantity = Math.max(1, consumed);

    const schema = useMemo(
        () =>
            z.object({
                quantity: z.coerce
                    .number()
                    .int("Quantity must be a whole number")
                    .min(minQuantity, `Quantity must be at least ${minQuantity}`),
                purchasePrice: z.preprocess(
                    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
                    z.coerce.number({error: "Purchase price is required"}).min(0, "Purchase price cannot be negative")
                ),
            }),
        [minQuantity]
    );

    const {
        register,
        handleSubmit,
        reset,
        setError,
        watch,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(schema),
        defaultValues: {
            quantity: item?.quantity ?? 1,
            purchasePrice: item?.purchasePrice ?? 0,
        },
    });

    const updateItemMutation = useUpdateStockItem(stockId, {
        setError,
        onSuccess: () => onOpenChange(false),
    });

    useEffect(() => {
        if (item) {
            reset({
                quantity: item.quantity,
                purchasePrice: item.purchasePrice,
            });
        }
    }, [item, reset]);

    const quantity = watch("quantity");
    const purchasePrice = watch("purchasePrice");
    const projectedRemaining = Math.max(0, (Number(quantity) || 0) - consumed);
    const projectedSubtotal = (Number(quantity) || 0) * (Number(purchasePrice) || 0);

    const onSubmit = (data) => {
        if (!item) return;
        updateItemMutation.mutate({
            itemId: item.id,
            quantity: data.quantity,
            purchasePrice: data.purchasePrice,
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-[calc(100%-2rem)] sm:max-w-[460px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Edit Stock Item</DialogTitle>
                    <DialogDescription>
                        Update batch quantity and unit purchase cost for{" "}
                        <span className="font-medium text-slate-900">{text(item?.productName)}</span>.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-1">
                    <InputError errors={errors} field={GLOBAL_ERROR}/>

                    {consumed > 0 && (
                        <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                            {num(consumed)} unit(s) from this batch have already been sold or allocated.
                            Initial quantity cannot be reduced below {num(minQuantity)}.
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField label="Initial Quantity" field="quantity" errors={errors} required>
                            <Input
                                id="quantity"
                                type="number"
                                min={minQuantity}
                                step={1}
                                aria-invalid={Boolean(errors.quantity)}
                                className="h-10"
                                {...register("quantity")}
                            />
                        </FormField>

                        <FormField label="Unit Purchase Price" field="purchasePrice" errors={errors} required>
                            <Input
                                id="purchasePrice"
                                type="number"
                                min={0}
                                step="0.01"
                                aria-invalid={Boolean(errors.purchasePrice)}
                                className="h-10"
                                {...register("purchasePrice")}
                            />
                        </FormField>
                    </div>

                    <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 border border-slate-200 p-3 text-sm">
                        <div>
                            <p className="text-xs text-slate-500">Projected Remaining</p>
                            <p className="font-semibold text-slate-900">{num(projectedRemaining)}</p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs text-slate-500">Projected Subtotal</p>
                            <p className="font-semibold text-slate-900">{price(projectedSubtotal)}</p>
                        </div>
                    </div>

                    <DialogFooter className="pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={updateItemMutation.isPending}
                            onClick={() => onOpenChange(false)}
                        >
                            Cancel
                        </Button>
                        {updateItemMutation.isPending ? (
                            <ButtonLoading/>
                        ) : (
                            <Button type="submit">
                                Save Item
                            </Button>
                        )}
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
