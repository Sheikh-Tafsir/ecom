import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {useNavigate} from "react-router-dom";
import {AuthenticatedAxios, PublicAxios} from "@/services/http/Axios";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {compressImages} from "@/utils/ImageUtils";
import {handleErrors} from "@/utils/ErrorUtils";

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

/**
 * Fetches editable product fields (including image metadata and categories) for admins.
 */
export const useProductForEdit = (id) =>
    useQuery({
        enabled: Boolean(id),
        queryKey: queryKeys.products.edit(id),
        queryFn: async () => {
            const response = await AuthenticatedAxios.get(`/products/${id}/edit`);
            return response.data.data;
        },
    });

/**
 * Provides create/update mutation for ProductSave with multipart image compression and progress tracking.
 */
export const useSaveProduct = ({id, newImages, onUploadProgress, resetProgress, setError, onCreatedReset} = {}) => {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const isEditPage = Boolean(id);

    const buildFormData = async (data) => {
        const formData = new FormData();
        Object.entries(data).forEach(([key, value]) => {
            if (Array.isArray(value)) {
                value.forEach((item) => formData.append(key, item));
            } else {
                formData.append(key, value ?? "");
            }
        });
        const compressedImages = await compressImages(newImages);
        compressedImages.forEach((file) => {
            formData.append("images", file);
        });
        return formData;
    };

    return useMutation({
        mutationFn: async (data) => {
            resetProgress?.();
            const formData = await buildFormData(data);

            if (isEditPage) {
                await AuthenticatedAxios.put(`/products/${id}`, formData, {
                    headers: {"Content-Type": "multipart/form-data"},
                    timeout: 1000 * 60 * 5,
                    onUploadProgress,
                });
                return {id, isNew: false};
            }

            const response = await AuthenticatedAxios.post("/products", formData, {
                headers: {"Content-Type": "multipart/form-data"},
                timeout: 12000,
                onUploadProgress,
            });
            return {id: response.data.data, isNew: true};
        },
        onSuccess: async (result) => {
            toastify(TOAST_TYPE.SUCCESS, `Product ${result.isNew ? "created" : "updated"} successfully`);
            await queryClient.invalidateQueries({queryKey: queryKeys.products.all});
            if (result.isNew) {
                onCreatedReset?.();
            }
            navigate(`/products/${result.id}`, {replace: true});
        },
        onError: (error) => {
            handleErrors(error, setError);
        },
    });
};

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
