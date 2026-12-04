import {useCallback, useEffect, useMemo, useState} from "react";
import {Search} from "lucide-react";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import {z} from "zod";

import ProductCard from "./ProductCard";
import ProductFilterToolbar from "./components/ProductFilterToolbar";
import ProductFilterChatbot from "./components/ProductFilterChatbot";
import PaginationButton from "@/components/common/PaginationButton";
import PageLoadingOverlay from "@/components/common/pageLoadingOverlay/PageLoadingOverlay";
import {Button} from "@/components/ui/button";
import SEO from "@/common/SEO";
import {toastify} from "@/common/toastify.js";
import {TOAST_TYPE} from "@/constants/app.constants";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {useListPage} from "@/hooks/useListPage";
import {createListFetcher} from "@/services/api";
import {FIRST_PAGE} from "@/utils/PaginationUtils";
import {useProductCategories} from "./hooks/useProducts";
import {
    ALLOWED_PRODUCT_SORT_FIELDS,
    PRODUCT_FILTER_DEFAULTS,
    buildActiveFilterChips,
    buildProductFilterFormValues,
    buildProductFilterQueryParams,
} from "./utils/productFilterUtils";

const fetchProducts = createListFetcher("/products", {
    isPublic: true,
    mapParams: (p) => ({
        name: p.search || undefined,
        category: p.category || undefined,
        minPrice: p.minPrice || undefined,
        maxPrice: p.maxPrice || undefined,
        minRating: p.minRating || undefined,
        inStock: p.inStock === true || p.inStock === "true" ? true : undefined,
    }),
});

const productFilterSchema = z.object({
    search: z.string().optional(),
    category: z.string().optional(),
    sort: z.string().optional(),
    minPrice: z.string().optional(),
    maxPrice: z.string().optional(),
    minRating: z.string().optional(),
    inStock: z.boolean().optional(),
});

export default function Products() {
    const [isChatOpen, setIsChatOpen] = useState(false);

    const {
        items: products,
        totalPages,
        totalElements,
        filters,
        query: {isPending: isProductsLoading},
        updateQuery,
    } = useListPage({
        queryKey: (f) => queryKeys.products.list(f),
        queryFn: fetchProducts,
        allowedSortFields: ALLOWED_PRODUCT_SORT_FIELDS,
        extraFilters: (qp) => ({
            search: qp.search || "",
            category: qp.category || "",
            minPrice: qp.minPrice || "",
            maxPrice: qp.maxPrice || "",
            minRating: qp.minRating || "",
            inStock: qp.inStock === "true",
        }),
        errorMessage: "Failed to show products",
    });

    const {sort, search, category, minPrice, maxPrice, minRating, inStock} = filters;

    const {register, control, watch, reset} = useForm({
        resolver: zodResolver(productFilterSchema),
        defaultValues: PRODUCT_FILTER_DEFAULTS,
    });

    const watchedSearch = watch("search") ?? "";
    const watchedMinPrice = watch("minPrice") ?? "";
    const watchedMaxPrice = watch("maxPrice") ?? "";

    useEffect(() => {
        reset(buildProductFilterFormValues({sort, search, category, minPrice, maxPrice, minRating, inStock}));
    }, [search, category, sort, minPrice, maxPrice, minRating, inStock, reset]);

    useEffect(() => {
        const trimmed = watchedSearch.trim();
        if (trimmed === search) return;

        const timer = setTimeout(() => {
            updateQuery({search: trimmed || undefined, page: FIRST_PAGE});
        }, 400);

        return () => clearTimeout(timer);
    }, [watchedSearch, search, updateQuery]);

    useEffect(() => {
        const trimmedMin = String(watchedMinPrice).trim();
        const trimmedMax = String(watchedMaxPrice).trim();
        if (trimmedMin === String(minPrice) && trimmedMax === String(maxPrice)) return;

        const timer = setTimeout(() => {
            updateQuery({
                minPrice: trimmedMin || undefined,
                maxPrice: trimmedMax || undefined,
                page: FIRST_PAGE,
            });
        }, 400);

        return () => clearTimeout(timer);
    }, [watchedMinPrice, watchedMaxPrice, minPrice, maxPrice, updateQuery]);

    const applyCatalogFilters = useCallback((rawFilters) => {
        reset(buildProductFilterFormValues(rawFilters));
        updateQuery(buildProductFilterQueryParams(rawFilters));
    }, [reset, updateQuery]);

    const handleResetAllFilters = useCallback(() => {
        applyCatalogFilters({});
    }, [applyCatalogFilters]);

    const handleApplyBotFilters = useCallback((botFilters) => {
        if (!botFilters) return;
        applyCatalogFilters(botFilters);
    }, [applyCatalogFilters]);

    const activeFilterChips = useMemo(
        () => buildActiveFilterChips(filters, updateQuery),
        [filters, updateQuery]
    );

    const {
        data: categories = [],
        isFetching: isCategoriesLoading,
        isError: isCategoriesError,
    } = useProductCategories();

    useEffect(() => {
        if (!isCategoriesError) return;
        toastify(TOAST_TYPE.ERROR, "Failed to show categories");
    }, [isCategoriesError]);

    return (
        <div className="min-h-screen">
            <SEO
                title="Shop All Products | Aspire"
                description="Browse our curated collection of high-quality products. Filter by category, price, and customer ratings to find what you love."
                canonicalUrl="/products"
                ogType="website"
            />
            {(isCategoriesLoading || isProductsLoading) && <PageLoadingOverlay/>}

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
                    <div>
                        <h1 className="text-4xl font-bold text-slate-900 tracking-tight mb-2">Explore Products</h1>
                        <p className="text-slate-500 font-medium">
                            Discover premium tools and resources for your journey
                        </p>
                    </div>

                    <div className="flex items-center bg-white px-4 py-2 rounded-2xl border border-slate-100 shadow-sm h-fit">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-r border-slate-100 pr-3 mr-3">
                            Results
                        </span>
                        <span className="text-sm font-black text-blue-600">{totalElements}</span>
                    </div>
                </div>

                <ProductFilterToolbar
                    register={register}
                    control={control}
                    categories={categories}
                    inStock={inStock}
                    activeFilterChips={activeFilterChips}
                    updateQuery={updateQuery}
                    onResetAll={handleResetAllFilters}
                    onOpenAiFilter={() => setIsChatOpen(true)}
                />

                {products.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8 mb-16 animate-in fade-in slide-in-from-bottom-8 duration-700">
                        {products.map((p) => (
                            <ProductCard key={p.id} product={p}/>
                        ))}
                    </div>
                ) : (
                    <div className="bg-white rounded-[3rem] border border-slate-100 shadow-sm py-32 flex flex-col items-center justify-center text-center px-4 animate-in fade-in zoom-in duration-500 mb-16">
                        <div className="relative mb-6">
                            <div className="absolute -inset-4 bg-slate-100/50 rounded-full blur-2xl"/>
                            <div className="relative w-24 h-24 bg-slate-50 rounded-lg rotate-12 flex items-center justify-center border border-slate-100 shadow-sm">
                                <Search className="h-10 w-10 text-slate-300 transform -rotate-12"/>
                            </div>
                        </div>
                        <h3 className="text-2xl font-black text-slate-900 mb-2 tracking-tight">No products found</h3>
                        <p className="text-slate-500 max-w-[320px] font-medium leading-relaxed mb-8">
                            We couldn&apos;t find anything matching {watchedSearch ? `“${watchedSearch}”` : "your selected filters"}. Try adjusting keywords or
                            clearing your filters.
                        </p>
                        <Button
                            variant="outline"
                            className="rounded-lg h-12 px-6 font-bold text-slate-600 border-slate-200 hover:bg-slate-50"
                            onClick={handleResetAllFilters}
                        >
                            Reset all filters
                        </Button>
                    </div>
                )}

                <div className="flex justify-center border-t border-slate-200 pt-10">
                    <PaginationButton totalPages={totalPages}/>
                </div>
            </div>

            <ProductFilterChatbot
                isOpen={isChatOpen}
                onOpenChange={setIsChatOpen}
                currentFilters={filters}
                onApplyFilters={handleApplyBotFilters}
            />
        </div>
    );
}
