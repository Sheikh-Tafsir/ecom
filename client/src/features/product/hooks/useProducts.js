import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {AuthenticatedAxios, PublicAxios} from "@/services/http/Axios";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";

export const useProductCategories = () =>
    useQuery({
        queryKey: queryKeys.categories.all,
        queryFn: async () => {
            const response = await PublicAxios.get("/categories");
            return response.data?.data || [];
        },
    });

export const useProductDetail = (id) =>
    useQuery({
        enabled: Boolean(id),
        queryKey: queryKeys.products.detail(id),
        queryFn: async () => {
            const response = await PublicAxios.get(`/products/${id}`);
            return response.data.data;
        },
    });

export const useDeleteProduct = ({onSuccess} = {}) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (productId) => {
            await AuthenticatedAxios.delete(`/products/${productId}`);
        },
        onSuccess: () => {
            toastify(TOAST_TYPE.SUCCESS, "Product deleted successfully");
            queryClient.invalidateQueries({queryKey: queryKeys.products.all});
            queryClient.invalidateQueries({queryKey: queryKeys.wishlists.all});
            onSuccess?.();
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, err?.response?.data?.message || "Failed to delete product");
        },
    });
};
