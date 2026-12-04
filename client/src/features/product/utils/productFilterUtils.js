import {PRODUCT_SORTBY} from "@/constants/product.constants";
import {CURRENCY_SYMBOL} from "@/utils/DisplayUtils";
import {ALL_SELECTED} from "@/utils/PaginationUtils";

export const ALLOWED_PRODUCT_SORT_FIELDS = new Set([
    "createdAt",
    "price",
    "name",
    "rating",
]);

export const RATING_OPTIONS = [
    {label: "Any Rating", value: ALL_SELECTED},
    {label: "4.5+ Stars", value: "4.5"},
    {label: "4.0+ Stars", value: "4"},
    {label: "3.0+ Stars", value: "3"},
];

export const SORT_LABEL_BY_VALUE = Object.values(PRODUCT_SORTBY).reduce((acc, opt) => {
    acc[opt.value] = opt.label;
    return acc;
}, {});

export const PRODUCT_FILTER_DEFAULTS = {
    search: "",
    category: ALL_SELECTED,
    sort: PRODUCT_SORTBY.NEWEST.value,
    minPrice: "",
    maxPrice: "",
    minRating: ALL_SELECTED,
    inStock: false,
};

export const buildProductFilterFormValues = (raw = {}) => ({
    search: raw.search || "",
    category: raw.category || ALL_SELECTED,
    sort: raw.sort || PRODUCT_SORTBY.NEWEST.value,
    minPrice: raw.minPrice != null && raw.minPrice !== "" ? String(raw.minPrice) : "",
    maxPrice: raw.maxPrice != null && raw.maxPrice !== "" ? String(raw.maxPrice) : "",
    minRating: raw.minRating != null && raw.minRating !== "" ? String(raw.minRating) : ALL_SELECTED,
    inStock: Boolean(raw.inStock),
});

export const buildProductFilterQueryParams = (raw = {}) => ({
    search: raw.search || "",
    category: raw.category || ALL_SELECTED,
    sort: raw.sort || PRODUCT_SORTBY.NEWEST.value,
    minPrice: raw.minPrice != null && raw.minPrice !== "" ? String(raw.minPrice) : "",
    maxPrice: raw.maxPrice != null && raw.maxPrice !== "" ? String(raw.maxPrice) : "",
    minRating: raw.minRating != null && raw.minRating !== "" ? String(raw.minRating) : ALL_SELECTED,
    inStock: raw.inStock ? "true" : "",
});

export const buildActiveFilterChips = (filters, updateQuery) => {
    const chips = [];
    const {search, category, minPrice, maxPrice, minRating, inStock, sort} = filters;

    if (search) {
        chips.push({key: "search", label: `Search: "${search}"`, clear: () => updateQuery({search: ""})});
    }
    if (category) {
        chips.push({key: "category", label: `Category: ${category}`, clear: () => updateQuery({category: ALL_SELECTED})});
    }
    if (minPrice) {
        chips.push({key: "minPrice", label: `Min: ${CURRENCY_SYMBOL}${minPrice}`, clear: () => updateQuery({minPrice: ""})});
    }
    if (maxPrice) {
        chips.push({key: "maxPrice", label: `Max: ${CURRENCY_SYMBOL}${maxPrice}`, clear: () => updateQuery({maxPrice: ""})});
    }
    if (minRating) {
        chips.push({key: "minRating", label: `Rating: ${minRating}+ ★`, clear: () => updateQuery({minRating: ALL_SELECTED})});
    }
    if (inStock) {
        chips.push({key: "inStock", label: "In Stock Only", clear: () => updateQuery({inStock: ""})});
    }
    if (sort && sort !== PRODUCT_SORTBY.NEWEST.value) {
        chips.push({
            key: "sort",
            label: `Sort: ${SORT_LABEL_BY_VALUE[sort] || sort}`,
            clear: () => updateQuery({sort: PRODUCT_SORTBY.NEWEST.value}),
        });
    }

    return chips;
};
