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
            <div className="grid lg:grid-cols-4 gap-6 mb-6">
                <div className="lg:col-span-2 relative group">
                    <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                        <Search className="h-5 w-5 text-slate-400 group-focus-within:text-blue-500 transition-colors"/>
                    </div>
                    <Input
                        placeholder="Search for premium products..."
                        {...register("search")}
                        className="h-14 pl-12 rounded-lg bg-white border-slate-100 shadow-sm focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all font-medium"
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
                            <SelectTrigger className="h-14 rounded-lg bg-white border-slate-100 shadow-sm focus:ring-4 focus:ring-blue-50 font-bold text-slate-700">
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Cat:</span>
                                    <SelectValue placeholder="All Categories"/>
                                </div>
                            </SelectTrigger>

                            <SelectContent className="rounded-lg border-slate-100 shadow-xl p-2">
                                <SelectItem value={ALL_SELECTED} className="rounded-lg py-2.5 font-semibold">
                                    All Categories
                                </SelectItem>
                                {categories.map((c) => (
                                    <SelectItem key={c.id} value={c.name} className="rounded-lg py-2.5">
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
                            <SelectTrigger className="h-14 rounded-lg bg-white border-slate-100 shadow-sm focus:ring-4 focus:ring-blue-50 font-bold text-slate-700">
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Sort:</span>
                                    <SelectValue placeholder="Latest"/>
                                </div>
                            </SelectTrigger>

                            <SelectContent className="rounded-lg border-slate-100 shadow-xl p-2">
                                {Object.values(PRODUCT_SORTBY).map((opt) => (
                                    <SelectItem key={opt.value} value={opt.value} className="rounded-lg py-2.5 font-semibold">
                                        {opt.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                />
            </div>

            {/* Secondary Price / Rating / Stock / AI Filter */}
            <div className="mb-10 rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
                    <div className="relative">
                        <span className="absolute inset-y-0 left-3 flex items-center text-xs font-bold text-slate-400">
                            Min {CURRENCY_SYMBOL}
                        </span>
                        <Input
                            type="number"
                            min={0}
                            step="any"
                            placeholder="0"
                            aria-label="Minimum price"
                            {...register("minPrice")}
                            className="h-11 pl-14 bg-slate-50/50 border-slate-200 rounded-lg"
                        />
                    </div>

                    <div className="relative">
                        <span className="absolute inset-y-0 left-3 flex items-center text-xs font-bold text-slate-400">
                            Max {CURRENCY_SYMBOL}
                        </span>
                        <Input
                            type="number"
                            min={0}
                            step="any"
                            placeholder="Any"
                            aria-label="Maximum price"
                            {...register("maxPrice")}
                            className="h-11 pl-14 bg-slate-50/50 border-slate-200 rounded-lg"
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
                                <SelectTrigger className="h-11 rounded-lg bg-slate-50/50 border-slate-200 font-semibold text-slate-700">
                                    <div className="flex items-center gap-2">
                                        <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400"/>
                                        <SelectValue placeholder="Any Rating"/>
                                    </div>
                                </SelectTrigger>
                                <SelectContent className="rounded-lg border-slate-100 shadow-xl p-1">
                                    {RATING_OPTIONS.map((opt) => (
                                        <SelectItem key={opt.value} value={opt.value} className="rounded-md py-2 font-medium">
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
                            "h-11 rounded-lg font-semibold justify-center gap-2 border-slate-200",
                            inStock
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                : "bg-slate-50/50 text-slate-700 hover:bg-slate-100"
                        )}
                    >
                        {inStock && <Check className="h-4 w-4"/>}
                        In Stock Only
                    </Button>

                    <Button
                        type="button"
                        onClick={onOpenAiFilter}
                        className="h-11 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-semibold gap-2"
                    >
                        <Sparkles className="h-4 w-4"/>
                        Ask AI Filter
                    </Button>
                </div>

                {activeFilterChips.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                            Active:
                        </span>
                        {activeFilterChips.map((chip) => (
                            <Badge
                                key={chip.key}
                                variant="secondary"
                                className="bg-blue-50 text-blue-700 border border-blue-100 px-2.5 py-1 text-xs font-semibold flex items-center gap-1.5"
                            >
                                <span>{chip.label}</span>
                                <button
                                    type="button"
                                    onClick={chip.clear}
                                    aria-label={`Remove ${chip.label}`}
                                    className="hover:text-blue-900 rounded-full"
                                >
                                    <X className="h-3 w-3"/>
                                </button>
                            </Badge>
                        ))}
                        <button
                            type="button"
                            onClick={onResetAll}
                            className="text-xs font-semibold text-slate-500 hover:text-rose-600 ml-1 transition-colors"
                        >
                            Clear all
                        </button>
                    </div>
                )}
            </div>
        </>
    );
};

export default ProductFilterToolbar;
