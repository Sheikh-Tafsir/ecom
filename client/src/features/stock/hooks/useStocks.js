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

const invalidateAllStockDependents = (queryClient) =>
    Promise.all([
        queryClient.invalidateQueries({queryKey: queryKeys.stocks.all}),
        queryClient.invalidateQueries({queryKey: queryKeys.stockItems.all}),
        queryClient.invalidateQueries({queryKey: queryKeys.products.all}),
        queryClient.invalidateQueries({queryKey: queryKeys.sales.all}),
    ]);

const useStockDetailMutation = (
    stockId,
    {mutationFn, successMessage, errorMessage, setError, onSuccess}
) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn,
        onSuccess: async (updatedStock) => {
            if (updatedStock && stockId) {
                queryClient.setQueryData(queryKeys.stocks.detail(stockId), updatedStock);
            }
            toastify(TOAST_TYPE.SUCCESS, successMessage);
            await invalidateAllStockDependents(queryClient);
            onSuccess?.(updatedStock);
        },
        onError: (error) => {
            if (setError) {
                handleErrors(error, setError);
            } else {
                toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || errorMessage);
            }
        },
    });
};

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
            await invalidateAllStockDependents(queryClient);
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

/**
 * Updates an entire stock batch (quantities, unit purchase prices, or item removals).
 */
export const useUpdateStock = (stockId, {setError, onSuccess} = {}) =>
    useStockDetailMutation(stockId, {
        mutationFn: async (items) => {
            const response = await AuthenticatedAxios.put(`/stocks/${stockId}`, {
                items: items.map((item) => ({
                    id: item.id,
                    quantity: Number(item.quantity),
                    purchasePrice: Number(item.purchasePrice),
                })),
            });
            return response.data.data;
        },
        successMessage: "Stock batch updated",
        errorMessage: "Failed to update stock batch",
        setError,
        onSuccess,
    });

/**
 * Adds a new product item to an existing stock batch.
 */
export const useAddStockItem = (stockId, {setError, onSuccess} = {}) =>
    useStockDetailMutation(stockId, {
        mutationFn: async ({productId, quantity, purchasePrice}) => {
            const response = await AuthenticatedAxios.post(`/stocks/${stockId}/items`, {
                productId,
                quantity: Number(quantity),
                purchasePrice: Number(purchasePrice),
            });
            return response.data.data;
        },
        successMessage: "Item added to stock batch",
        errorMessage: "Failed to add item to stock batch",
        setError,
        onSuccess,
    });

/**
 * Updates an individual stock batch item's quantity or purchase price.
 */
export const useUpdateStockItem = (stockId, {setError, onSuccess} = {}) =>
    useStockDetailMutation(stockId, {
        mutationFn: async ({itemId, quantity, purchasePrice}) => {
            const response = await AuthenticatedAxios.put(
                `/stocks/${stockId}/items/${itemId}`,
                {
                    id: itemId,
                    quantity: Number(quantity),
                    purchasePrice: Number(purchasePrice),
                }
            );
            return response.data.data;
        },
        successMessage: "Stock item updated",
        errorMessage: "Failed to update stock item",
        setError,
        onSuccess,
    });

/**
 * Removes an individual item from a stock batch.
 */
export const useRemoveStockItem = (stockId, {onSuccess} = {}) =>
    useStockDetailMutation(stockId, {
        mutationFn: async (itemId) => {
            const response = await AuthenticatedAxios.delete(`/stocks/${stockId}/items/${itemId}`);
            return response.data.data;
        },
        successMessage: "Item removed from stock batch",
        errorMessage: "Failed to remove item from stock batch",
        onSuccess,
    });

/**
 * Deletes an entire stock batch and returns to the stock list.
 */
export const useDeleteStock = () => {
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    return useMutation({
        mutationFn: async (stockId) => {
            await AuthenticatedAxios.delete(`/stocks/${stockId}`);
        },
        onSuccess: async () => {
            toastify(TOAST_TYPE.SUCCESS, "Stock batch deleted");
            await invalidateAllStockDependents(queryClient);
            navigate("/stocks");
        },
        onError: (error) => {
            toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || "Failed to delete stock batch");
        },
    });
};
