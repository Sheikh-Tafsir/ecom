import {useState, useEffect} from "react";
import {useNavigate} from "react-router-dom";
import {Plus, Trash2, Search, Minus, PackagePlus} from "lucide-react";
import {useForm, useFieldArray} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {z} from "zod";

import {Button} from "@/components/ui/button.jsx";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card.jsx";
import {Input} from "@/components/ui/input.jsx";
import {Label} from "@/components/ui/label.jsx";
import {BackButton} from "@/components/common/BackButton";
import {ButtonLoading} from "@/components/common/ButtonLoading.jsx";
import InputError from "@/components/common/InputError.jsx";
import {TOAST_TYPE} from "@/constants/app.constants";
import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import {toastify} from "@/common/toastify.js";
import {CURRENCY_SYMBOL, alt, img, num, price} from "@/utils/DisplayUtils";
import {searchProductsForStock, useCreateStock} from "./hooks/useStocks";

const StockItemSchema = z.object({
    productId: z.string(),
    name: z.string(),
    image: z.string().optional(),
    quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
    purchasePrice: z.preprocess(
        (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
        z.coerce.number({error: "Purchase price is required"}).min(0, "Purchase price must be positive")
    ),
});

const StockSchema = z.object({
    items: z.array(StockItemSchema).min(1, "Please add at least one product"),
});

const StockCreate = () => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState("");
    const [searchResults, setSearchResults] = useState([]);
    const [isSearching, setIsSearching] = useState(false);

    const {
        register,
        control,
        handleSubmit,
        watch,
        setError,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(StockSchema),
        defaultValues: {
            items: [],
        },
    });

    const {fields, append, remove, update} = useFieldArray({
        control,
        name: "items",
    });

    const items = watch("items");
    const stockMutation = useCreateStock({setError});

    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            if (searchTerm.trim().length >= 2) {
                performSearch(searchTerm.trim());
            } else {
                setSearchResults([]);
            }
        }, 300);

        return () => clearTimeout(delayDebounceFn);
    }, [searchTerm]);

    const performSearch = async (name) => {
        setIsSearching(true);
        try {
            const data = await searchProductsForStock(name);
            setSearchResults(data);
        } catch (error) {
            toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || "Failed to search products");
            setSearchResults([]);
        } finally {
            setIsSearching(false);
        }
    };

    const addProductToItems = (product) => {
        if (items.some((item) => item.productId === product.id)) {
            toastify(TOAST_TYPE.INFO, "Product already added");
            setSearchTerm("");
            setSearchResults([]);
            return;
        }

        append({
            productId: product.id,
            name: product.name,
            image: product.image,
            quantity: 1,
            purchasePrice: product.price || 0,
        });
        setSearchTerm("");
        setSearchResults([]);
    };

    const onSubmit = (data) => {
        stockMutation.mutate(data.items);
    };

    const totalItems = items.reduce((acc, item) => acc + (parseInt(item.quantity, 10) || 0), 0);
    const totalCost = items.reduce(
        (acc, item) => acc + (parseFloat(item.quantity || 0) * parseFloat(item.purchasePrice || 0)),
        0
    );

    return (
        <div className="bg-slate-50 min-h-screen">
            <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-8 md:pt-4 md:pb-8 space-y-4">
                <BackButton url="/stocks" label="Back to Stock List"/>

                <div>
                    <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
                        New Stock Purchase
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Record an inventory restock batch and unit purchase costs
                    </p>
                </div>

                {/* Product Search Card */}
                <Card className="border border-slate-200 shadow-sm rounded-xl bg-white">
                    <CardHeader className="bg-slate-50/70 border-b border-slate-100 p-6">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-slate-100 border border-slate-200 rounded-lg text-slate-700">
                                <Search className="w-4 h-4"/>
                            </div>
                            <div>
                                <CardTitle className="text-base font-semibold text-slate-900">Search Products</CardTitle>
                                <CardDescription className="text-xs text-slate-500 mt-0.5">
                                    Search for catalog items to include in this stock entry
                                </CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-6">
                        <div className="relative">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4"/>
                            <Input
                                className="h-10 pl-10 pr-10"
                                placeholder="Type at least 2 characters to search..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            {isSearching && (
                                <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"/>
                                </div>
                            )}

                            {searchResults.length > 0 && (
                                <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-lg shadow-lg max-h-64 overflow-auto">
                                    {searchResults.map((product) => (
                                        <button
                                            key={product.id}
                                            type="button"
                                            className="w-full text-left p-3.5 hover:bg-blue-50 focus-visible:outline-none focus-visible:bg-blue-50 cursor-pointer flex justify-between items-center border-b border-slate-50 last:border-b-0 transition-colors"
                                            onClick={() => addProductToItems(product)}
                                        >
                                            <div className="flex items-center min-w-0 flex-1">
                                                <div className="w-12 h-12 shrink-0 rounded-lg overflow-hidden mr-3 bg-slate-100 border border-slate-100">
                                                    <img src={img(product.image)} alt={alt(product.name)} className="w-full h-full object-cover"/>
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <p className="font-medium text-slate-900 truncate">{product.name}</p>
                                                    <p className="text-xs text-slate-500 font-medium">
                                                        Price: {price(product.price)} &bull; Current Stock: {num(product.quantity)}
                                                    </p>
                                                </div>
                                            </div>
                                            <Plus className="h-4 w-4 text-blue-600 shrink-0 ml-2"/>
                                        </button>
                                    ))}
                                </div>
                            )}

                            {searchTerm.trim().length >= 2 && !isSearching && searchResults.length === 0 && (
                                <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-lg shadow-lg p-4 text-center text-sm font-medium text-slate-500">
                                    No matching products found
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Selected Items Form */}
                <form onSubmit={handleSubmit(onSubmit)}>
                    <Card className="border border-slate-200 shadow-sm rounded-xl bg-white overflow-hidden">
                        <CardHeader className="bg-slate-50/70 border-b border-slate-100 p-6">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-slate-100 border border-slate-200 rounded-lg text-slate-700">
                                    <PackagePlus className="w-4 h-4"/>
                                </div>
                                <div>
                                    <CardTitle className="text-base font-semibold text-slate-900">Selected Items</CardTitle>
                                    <CardDescription className="text-xs text-slate-500 mt-0.5">
                                        Set batch quantities and unit purchase prices
                                    </CardDescription>
                                </div>
                            </div>
                        </CardHeader>

                        <CardContent className="p-6 space-y-4">
                            <InputError errors={errors} field={GLOBAL_ERROR}/>

                            {fields.length === 0 ? (
                                <div className="text-center py-12 text-slate-500 font-medium text-sm border border-dashed border-slate-300 rounded-xl bg-slate-50">
                                    No items selected yet. Use the product search above to add items.
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {fields.map((field, index) => (
                                        <div
                                            key={field.id}
                                            className="flex flex-col md:flex-row md:items-center gap-4 p-4 border border-slate-200 rounded-xl bg-slate-50/70"
                                        >
                                            <div className="w-16 h-16 shrink-0 rounded-lg overflow-hidden bg-white border border-slate-200">
                                                <img
                                                    src={img(items[index]?.image)}
                                                    alt={alt(items[index]?.name)}
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>

                                            <div className="flex-1 min-w-0">
                                                <p className="font-medium text-slate-900 break-words">{items[index]?.name}</p>
                                                <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                                                    {items[index]?.productId}
                                                </p>
                                            </div>

                                            <div className="flex flex-wrap items-end gap-4">
                                                <div className="space-y-1.5">
                                                    <Label className="text-xs font-medium text-slate-700">
                                                        Quantity
                                                    </Label>
                                                    <div className="flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden h-10">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            aria-label="Decrease quantity"
                                                            className="h-10 w-9 rounded-none text-slate-600 hover:bg-slate-100"
                                                            onClick={() => {
                                                                const currentQty = parseInt(items[index].quantity, 10) || 1;
                                                                update(index, {...items[index], quantity: Math.max(1, currentQty - 1)});
                                                            }}
                                                        >
                                                            <Minus className="h-3.5 w-3.5"/>
                                                        </Button>
                                                        <Input
                                                            type="number"
                                                            aria-invalid={Boolean(errors.items?.[index]?.quantity)}
                                                            className="w-14 h-9 text-center font-medium text-sm border-0 focus-visible:ring-0 px-1"
                                                            {...register(`items.${index}.quantity`)}
                                                            min={1}
                                                        />
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            aria-label="Increase quantity"
                                                            className="h-10 w-9 rounded-none text-slate-600 hover:bg-slate-100"
                                                            onClick={() => {
                                                                const currentQty = parseInt(items[index].quantity, 10) || 0;
                                                                update(index, {...items[index], quantity: currentQty + 1});
                                                            }}
                                                        >
                                                            <Plus className="h-3.5 w-3.5"/>
                                                        </Button>
                                                    </div>
                                                    <InputError errors={errors} field={`items.${index}.quantity`}/>
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label className="text-xs font-medium text-slate-700">
                                                        Unit Price ({CURRENCY_SYMBOL})
                                                    </Label>
                                                    <Input
                                                        type="number"
                                                        step="0.01"
                                                        aria-invalid={Boolean(errors.items?.[index]?.purchasePrice)}
                                                        className="h-10 w-28 bg-white font-semibold"
                                                        {...register(`items.${index}.purchasePrice`)}
                                                        min={0}
                                                    />
                                                    <InputError errors={errors} field={`items.${index}.purchasePrice`}/>
                                                </div>

                                                <div className="space-y-1.5 text-right min-w-[90px]">
                                                    <Label className="text-xs font-medium text-slate-700">
                                                        Subtotal
                                                    </Label>
                                                    <p className="h-10 flex items-center justify-end font-semibold text-slate-900">
                                                        {price(parseFloat(items[index].quantity || 0) * parseFloat(items[index].purchasePrice || 0))}
                                                    </p>
                                                </div>

                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="icon"
                                                    aria-label="Remove item"
                                                    className="h-10 w-10 text-red-500 border-red-200 hover:text-red-700 hover:bg-red-50"
                                                    onClick={() => remove(index)}
                                                >
                                                    <Trash2 className="h-4 w-4"/>
                                                </Button>
                                            </div>
                                        </div>
                                    ))}

                                    <div className="mt-4 pt-4 border-t border-slate-200 flex flex-wrap justify-between items-center gap-4">
                                        <p className="text-sm font-medium text-slate-600">
                                            Total Items: <span className="text-slate-900">{totalItems}</span>
                                        </p>
                                        <p className="text-xl font-semibold text-slate-900">
                                            Total Cost: {price(totalCost)}
                                        </p>
                                    </div>
                                </div>
                            )}

                            <InputError errors={errors} field="items"/>
                        </CardContent>

                        <CardFooter className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex flex-col gap-4">
                            <div className="w-full flex gap-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={stockMutation.isPending}
                                    className="flex-1 h-10 border-slate-200 text-slate-700 hover:bg-slate-100"
                                    onClick={() => navigate("/stocks")}
                                >
                                    Cancel
                                </Button>
                                {stockMutation.isPending ? (
                                    <ButtonLoading className="flex-[2] h-10"/>
                                ) : (
                                    <Button
                                        type="submit"
                                        className="flex-[2] h-10"
                                        disabled={fields.length === 0}
                                    >
                                        Save Stock Purchase
                                    </Button>
                                )}
                            </div>
                        </CardFooter>
                    </Card>
                </form>
            </div>
        </div>
    );
};

export default StockCreate;
