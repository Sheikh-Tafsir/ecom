import {Controller} from "react-hook-form";
import {Check, Search, SlidersHorizontal, Sparkles, X} from "lucide-react";

import {Input} from "@/components/ui/input";
import {Badge} from "@/components/ui/badge";
import {Button} from "@/components/ui/button";
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {PRODUCT_SORTBY} from "@/constants/product.constants";
import {ALL_SELECTED} from "@/utils/PaginationUtils";
import {CURRENCY_SYMBOL} from "@/utils/DisplayUtils";
import {cn} from "@/lib/utils";
import {RATING_OPTIONS} from "../utils/productFilterUtils";

const ProductFilterToolbar = ({
    register,
    control,
    categories,
    inStock,
    activeFilterChips,
    updateQuery,
    onResetAll,
    onOpenAiFilter,
}) => {
    return (
        <>
            {/* Primary Search / Category / Sort */}
            <div className="grid lg:grid-cols-4 gap-4 mb-4">
                <div className="lg:col-span-2 relative group">
                    <div className="absolute inset-y-0 left-3.5 flex items-center pointer-events-none">
                        <Search className="h-4 w-4 text-slate-400"/>
                    </div>
                    <Input
                        placeholder="Search products..."
                        aria-label="Search products"
                        {...register("search")}
                        className="h-10 pl-10 bg-white shadow-sm font-normal"
                    />
                </div>

                <Controller
                    name="category"
                    control={control}
                    render={({field}) => (
                        <Select
                            value={field.value}
                            onValueChange={(val) => {
                                field.onChange(val);
                                updateQuery({category: val});
                            }}
                        >
                            <SelectTrigger className="h-10 rounded-lg bg-white border-slate-200 shadow-sm text-sm font-medium text-slate-700">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-slate-400 font-normal">Category:</span>
                                    <SelectValue placeholder="All Categories"/>
                                </div>
                            </SelectTrigger>

                            <SelectContent className="rounded-lg border-slate-200 shadow-md p-1">
                                <SelectItem value={ALL_SELECTED} className="rounded-md py-2">
                                    All Categories
                                </SelectItem>
                                {categories.map((c) => (
                                    <SelectItem key={c.id} value={c.name} className="rounded-md py-2">
                                        {c.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                />

                <Controller
                    name="sort"
                    control={control}
                    render={({field}) => (
                        <Select
                            value={field.value}
                            onValueChange={(val) => {
                                field.onChange(val);
                                updateQuery({sort: val});
                            }}
                        >
                            <SelectTrigger className="h-10 rounded-lg bg-white border-slate-200 shadow-sm text-sm font-medium text-slate-700">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-slate-400 font-normal">Sort:</span>
                                    <SelectValue placeholder="Latest"/>
                                </div>
                            </SelectTrigger>

                            <SelectContent className="rounded-lg border-slate-200 shadow-md p-1">
                                {Object.values(PRODUCT_SORTBY).map((opt) => (
                                    <SelectItem key={opt.value} value={opt.value} className="rounded-md py-2">
                                        {opt.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                />
            </div>

            {/* Secondary Price / Rating / Stock / AI Filter */}
            <div className="mb-8 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
                    <div className="relative">
                        <span className="absolute inset-y-0 left-3 flex items-center text-xs text-slate-400">
                            Min {CURRENCY_SYMBOL}
                        </span>
                        <Input
                            type="number"
                            min={0}
                            step="any"
                            placeholder="0"
                            aria-label="Minimum price"
                            {...register("minPrice")}
                            className="h-10 pl-14 bg-white border-slate-200 rounded-lg"
                        />
                    </div>

                    <div className="relative">
                        <span className="absolute inset-y-0 left-3 flex items-center text-xs text-slate-400">
                            Max {CURRENCY_SYMBOL}
                        </span>
                        <Input
                            type="number"
                            min={0}
                            step="any"
                            placeholder="Any"
                            aria-label="Maximum price"
                            {...register("maxPrice")}
                            className="h-10 pl-14 bg-white border-slate-200 rounded-lg"
                        />
                    </div>

                    <Controller
                        name="minRating"
                        control={control}
                        render={({field}) => (
                            <Select
                                value={field.value}
                                onValueChange={(val) => {
                                    field.onChange(val);
                                    updateQuery({minRating: val});
                                }}
                            >
                                <SelectTrigger className="h-10 rounded-lg bg-white border-slate-200 text-sm text-slate-700">
                                    <div className="flex items-center gap-2">
                                        <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400"/>
                                        <SelectValue placeholder="Any Rating"/>
                                    </div>
                                </SelectTrigger>
                                <SelectContent className="rounded-lg border-slate-200 shadow-md p-1">
                                    {RATING_OPTIONS.map((opt) => (
                                        <SelectItem key={opt.value} value={opt.value} className="rounded-md py-2">
                                            {opt.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                    />

                    <Button
                        type="button"
                        variant="outline"
                        aria-pressed={inStock}
                        onClick={() => updateQuery({inStock: inStock ? "" : "true"})}
                        className={cn(
                            "h-10 rounded-lg font-medium text-sm justify-center gap-2 border-slate-200",
                            inStock
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                : "bg-white text-slate-700 hover:bg-slate-50"
                        )}
                    >
                        {inStock && <Check className="h-4 w-4"/>}
                        In Stock Only
                    </Button>

                    <Button
                        type="button"
                        variant="outline"
                        onClick={onOpenAiFilter}
                        className="h-10 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200 font-medium text-sm gap-2"
                    >
                        <Sparkles className="h-4 w-4"/>
                        Ask AI Chatbot
                    </Button>
                </div>

                {activeFilterChips.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                        <span className="text-xs text-slate-500 mr-1">
                            Active filters:
                        </span>
                        {activeFilterChips.map((chip) => (
                            <Badge
                                key={chip.key}
                                variant="secondary"
                                className="bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-0.5 text-xs font-medium flex items-center gap-1.5"
                            >
                                <span>{chip.label}</span>
                                <button
                                    type="button"
                                    onClick={chip.clear}
                                    aria-label={`Remove ${chip.label}`}
                                    className="hover:text-slate-900 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/20"
                                >
                                    <X className="h-3 w-3"/>
                                </button>
                            </Badge>
                        ))}
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={onResetAll}
                            className="h-7 px-2 text-xs text-slate-500 hover:text-red-600 hover:bg-red-50 ml-1"
                        >
                            Clear all
                        </Button>
                    </div>
                )}
            </div>
        </>
    );
};

export default ProductFilterToolbar;
