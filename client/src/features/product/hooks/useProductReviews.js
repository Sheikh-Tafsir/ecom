import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {AuthenticatedAxios, PublicAxios} from "@/services/http/Axios";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {handleErrors} from "@/utils/ErrorUtils";

const invalidateProductReviewQueries = async (queryClient, productId) => {
    if (!productId) return;
    await Promise.all([
        queryClient.invalidateQueries({queryKey: queryKeys.reviews.all(productId)}),
        queryClient.invalidateQueries({queryKey: queryKeys.products.detail(productId)}),
    ]);
};

export const useProductReviewsList = (productId, page = 0) =>
    useQuery({
        enabled: Boolean(productId),
        queryKey: queryKeys.reviews.list(productId, page),
        queryFn: async () => {
            const response = await PublicAxios.get(`/products/${productId}/reviews`, {
                params: {page, size: 5, sort: "createdAt,DESC"},
            });
            return response.data.data;
        },
    });

export const useMyProductReview = (productId, userId) =>
    useQuery({
        enabled: Boolean(productId && userId),
        queryKey: queryKeys.reviews.mine(productId),
        queryFn: async () => {
            const response = await AuthenticatedAxios.get(`/products/${productId}/reviews/me`);
            return response.data?.data ?? null;
        },
    });

export const useSaveReview = (productId, {setError} = {}) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({reviewId, data}) => {
            const response = reviewId
                ? await AuthenticatedAxios.put(`/review/${reviewId}`, data)
                : await AuthenticatedAxios.post(`/products/${productId}/review`, data);
            return response.data?.data;
        },
        onSuccess: (_data, variables) => {
            toastify(
                TOAST_TYPE.SUCCESS,
                variables?.reviewId ? "Review updated successfully." : "Review added successfully."
            );
        },
        onError: (err) => handleErrors(err, setError),
        onSettled: () => invalidateProductReviewQueries(queryClient, productId),
    });
};

export const useUpdateReview = (productId, {onSuccess} = {}) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({reviewId, payload}) => {
            await AuthenticatedAxios.put(`/review/${reviewId}`, payload);
        },
        onSuccess: async () => {
            toastify(TOAST_TYPE.SUCCESS, "Review updated successfully");
            onSuccess?.();
            await invalidateProductReviewQueries(queryClient, productId);
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, err?.response?.data?.message || "Failed to update review");
        },
    });
};

export const useDeleteReview = (productId, {onSuccess} = {}) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (reviewId) => {
            await AuthenticatedAxios.delete(`/review/${reviewId}`);
        },
        onSuccess: async () => {
            toastify(TOAST_TYPE.SUCCESS, "Review deleted");
            onSuccess?.();
            await invalidateProductReviewQueries(queryClient, productId);
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, err?.response?.data?.message || "Failed to delete review");
        },
    });
};
