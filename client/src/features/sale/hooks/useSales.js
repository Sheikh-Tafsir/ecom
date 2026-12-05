import {createListFetcher} from "@/services/api";

export const fetchSales = createListFetcher("/sales", {
    mapParams: (p) => ({
        productName: p.productName || undefined,
        fromDate: p.fromDate || undefined,
        toDate: p.toDate || undefined,
    }),
});
