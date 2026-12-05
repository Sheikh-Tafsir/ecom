import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {useNavigate} from "react-router-dom";

import {AuthenticatedAxios} from "@/services/http/Axios";
import {createListFetcher} from "@/services/api";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {handleErrors} from "@/utils/ErrorUtils";
import {
    getStockIdempotencyKey,
    IDEMPOTENCY_HEADER,
    removeStockIdempotencyKey,
} from "@/utils/idempotencyUtil";

export const fetchStocks = createListFetcher("/stocks", {
    mapParams: (p) => ({
        productName: p.productName || undefined,
        fromDate: p.fromDate || undefined,
        toDate: p.toDate || undefined,
    }),
});

export const fetchStockItems = createListFetcher("/stocks/items", {
    mapParams: (p) => ({
        productName: p.productName || undefined,
        fromDate: p.fromDate || undefined,
        toDate: p.toDate || undefined,
    }),
});

export const searchProductsForStock = async (name) => {
    const response = await AuthenticatedAxios.get("/products/search", {params: {name}});
    return response.data.data || [];
};

/**
 * Fetches details for a single stock receipt by ID.
 */
export const useStockDetails = (id) =>
    useQuery({
        enabled: Boolean(id),
        queryKey: queryKeys.stocks.detail(id),
        queryFn: async () => {
            const response = await AuthenticatedAxios.get(`/stocks/${id}`);
            return response.data.data;
        },
    });

/**
 * Provides stock batch creation mutation with idempotency header and cache invalidation.
 */
export const useCreateStock = ({setError} = {}) => {
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    return useMutation({
        mutationFn: async (items) => {
            const idempotencyKey = getStockIdempotencyKey();
            const response = await AuthenticatedAxios.post(
                "/stocks",
                {
                    items: items.map((item) => ({
                        productId: item.productId,
                        quantity: item.quantity,
                        purchasePrice: item.purchasePrice,
                    })),
                },
                {
                    headers: {
                        [IDEMPOTENCY_HEADER]: idempotencyKey,
                    },
                }
            );
            return response.data.data;
        },
        onSuccess: async (stockId) => {
            removeStockIdempotencyKey();
            toastify(TOAST_TYPE.SUCCESS, "Successfully created stock");
            await Promise.all([
                queryClient.invalidateQueries({queryKey: queryKeys.stock.all}),
                queryClient.invalidateQueries({queryKey: queryKeys.stockItems.all}),
                queryClient.invalidateQueries({queryKey: queryKeys.products.all}),
            ]);
            navigate(`/stocks/${stockId}`);
        },
        onError: (error) => {
            if (setError) {
                handleErrors(error, setError);
            }
            if (error?.response) {
                removeStockIdempotencyKey();
            }
        },
    });
};
