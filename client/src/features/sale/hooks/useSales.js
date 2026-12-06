import {useQuery, keepPreviousData} from "@tanstack/react-query";
import {AuthenticatedAxios} from "@/services/http/Axios";
import {createListFetcher} from "@/services/api";
import {queryKeys} from "@/services/reactQuery/queryKeys";

export const fetchSales = createListFetcher("/sales", {
    mapParams: (p) => ({
        productName: p.productName || undefined,
        fromDate: p.fromDate || undefined,
        toDate: p.toDate || undefined,
    }),
});

export const useSaleAnalytics = ({productName, fromDate, toDate, lowStockThreshold = 10} = {}) =>
    useQuery({
        queryKey: queryKeys.sales.analytics({productName, fromDate, toDate, lowStockThreshold}),
        queryFn: async () => {
            const response = await AuthenticatedAxios.get("/sales/analytics", {
                params: {
                    productName: productName || undefined,
                    fromDate: fromDate || undefined,
                    toDate: toDate || undefined,
                    lowStockThreshold,
                },
            });
            return response.data?.data;
        },
        placeholderData: keepPreviousData,
    });
