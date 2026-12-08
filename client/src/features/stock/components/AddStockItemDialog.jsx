import {useEffect, useState} from "react";
import {Plus, Search} from "lucide-react";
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
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import {alt, img, num, price} from "@/utils/DisplayUtils";
import {searchProductsForStock, useAddStockItem} from "../hooks/useStocks";

const addStockItemSchema = z.object({
    productId: z.string().min(1, "Select a product"),
    quantity: z.coerce
        .number()
        .int("Quantity must be a whole number")
        .min(1, "Quantity must be at least 1"),
    purchasePrice: z.preprocess(
        (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
        z.coerce.number({error: "Purchase price is required"}).min(0, "Purchase price cannot be negative")
    ),
});

/**
 * Modal dialog allowing super admins to search for a product and append it to an existing stock batch.
 */
export default function AddStockItemDialog({
    stockId,
    open,
    onOpenChange,
    existingProductIds = [],
}) {
    const [searchTerm, setSearchTerm] = useState("");
    const [searchResults, setSearchResults] = useState([]);
    const [isSearching, setIsSearching] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState(null);

    const {
        register,
        handleSubmit,
        reset,
        setValue,
        setError,
        clearErrors,
        watch,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(addStockItemSchema),
        defaultValues: {
            productId: "",
            quantity: 1,
            purchasePrice: 0,
        },
    });

    const addItemMutation = useAddStockItem(stockId, {
        setError,
        onSuccess: () => onOpenChange(false),
    });

    useEffect(() => {
        if (!open) {
            setSearchTerm("");
            setSearchResults([]);
            setSelectedProduct(null);
            reset({productId: "", quantity: 1, purchasePrice: 0});
        }
    }, [open, reset]);

    useEffect(() => {
        const trimmed = searchTerm.trim();
        if (trimmed.length < 2) {
            setSearchResults([]);
            return undefined;
        }

        let cancelled = false;
        const timer = setTimeout(async () => {
            setIsSearching(true);
            try {
                const results = await searchProductsForStock(trimmed);
                if (!cancelled) {
                    setSearchResults(results);
                }
            } catch (error) {
                if (!cancelled) {
                    toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || "Failed to search products");
                    setSearchResults([]);
                }
            } finally {
                if (!cancelled) {
                    setIsSearching(false);
                }
            }
        }, 300);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [searchTerm]);

    const handleSelectProduct = (product) => {
        setSelectedProduct(product);
        setValue("productId", product.id, {shouldValidate: true});
        setValue("purchasePrice", product.price ?? 0, {shouldValidate: true});
        clearErrors("productId");
        setSearchTerm("");
        setSearchResults([]);
    };

    const quantity = watch("quantity");
    const purchasePrice = watch("purchasePrice");
    const subtotalPreview = (Number(quantity) || 0) * (Number(purchasePrice) || 0);
    const existingSet = new Set(existingProductIds);

    const onSubmit = (data) => {
        addItemMutation.mutate(data);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-[calc(100%-2rem)] sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Add Item to Stock Batch</DialogTitle>
                    <DialogDescription>
                        Search for a catalog product not already in this batch and set its quantity and unit cost.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-1">
                    <InputError errors={errors} field={GLOBAL_ERROR}/>

                    {!selectedProduct ? (
                        <FormField label="Find Product" field="productId" errors={errors} required>
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"/>
                                <Input
                                    id="add-stock-product-search"
                                    aria-invalid={Boolean(errors.productId)}
                                    placeholder="Type at least 2 characters to search..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="h-10 pl-9"
                                />
                                {isSearching && (
                                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"/>
                                    </div>
                                )}
                            </div>

                            {searchResults.length > 0 && (
                                <div className="max-h-52 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100 bg-white">
                                    {searchResults.map((product) => {
                                        const alreadyInBatch = existingSet.has(product.id);
                                        return (
                                            <button
                                                key={product.id}
                                                type="button"
                                                disabled={alreadyInBatch}
                                                onClick={() => handleSelectProduct(product)}
                                                className="w-full text-left p-2.5 flex items-center justify-between gap-3 hover:bg-blue-50 focus-visible:outline-none focus-visible:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="w-10 h-10 shrink-0 rounded-md overflow-hidden bg-slate-100 border border-slate-200">
                                                        <img
                                                            src={img(product.image)}
                                                            alt={alt(product.name)}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-medium text-slate-900 truncate">
                                                            {product.name}
                                                        </p>
                                                        <p className="text-xs text-slate-500">
                                                            List price: {price(product.price)} &bull; In stock: {num(product.quantity)}
                                                        </p>
                                                    </div>
                                                </div>
                                                {alreadyInBatch ? (
                                                    <span className="text-xs text-slate-500 font-medium shrink-0">
                                                        In batch
                                                    </span>
                                                ) : (
                                                    <Plus className="w-4 h-4 text-blue-600 shrink-0"/>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {searchTerm.trim().length >= 2 && !isSearching && searchResults.length === 0 && (
                                <p className="text-xs text-slate-500 py-2">No matching products found.</p>
                            )}
                        </FormField>
                    ) : (
                        <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 rounded-md overflow-hidden bg-white border border-slate-200">
                                    <img
                                        src={img(selectedProduct.image)}
                                        alt={alt(selectedProduct.name)}
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-slate-900 truncate">
                                        {selectedProduct.name}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Current catalog stock: {num(selectedProduct.quantity)}
                                    </p>
                                </div>
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setSelectedProduct(null);
                                    setValue("productId", "");
                                }}
                            >
                                Change
                            </Button>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField label="Initial Quantity" field="quantity" errors={errors} required>
                            <Input
                                id="quantity"
                                type="number"
                                min={1}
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

                    <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm">
                        <span className="text-slate-600 font-medium">Estimated Item Subtotal</span>
                        <span className="font-semibold text-slate-900">{price(subtotalPreview)}</span>
                    </div>

                    <DialogFooter className="pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={addItemMutation.isPending}
                            onClick={() => onOpenChange(false)}
                        >
                            Cancel
                        </Button>
                        {addItemMutation.isPending ? (
                            <ButtonLoading/>
                        ) : (
                            <Button type="submit">
                                Add Item
                            </Button>
                        )}
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
