import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";

import {AuthenticatedAxios, PublicAxios} from "@/services/http/Axios";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {handleErrors} from "@/utils/ErrorUtils";

/**
 * Fetches all promotional banners for admin management.
 */
export const useBanners = () =>
    useQuery({
        queryKey: queryKeys.banners.all,
        queryFn: async () => {
            const response = await AuthenticatedAxios.get("/banners");
            return response.data.data || [];
        },
    });

/**
 * Fetches active banners displayed on the storefront homepage.
 */
export const useActiveBanners = () =>
    useQuery({
        queryKey: [...queryKeys.banners.all, "active"],
        queryFn: async () => {
            const response = await PublicAxios.get("/banners/active");
            return response.data.data || [];
        },
    });

/**
 * Provides create, update, and delete mutations for banner management.
 */
export const useBannerMutations = ({setError, onSaveSuccess} = {}) => {
    const queryClient = useQueryClient();

    const saveBannerMutation = useMutation({
        mutationFn: async ({id, data}) => {
            if (id) {
                const res = await AuthenticatedAxios.put(`/banners/${id}`, data);
                return res.data.data;
            }
            const res = await AuthenticatedAxios.post("/banners", data);
            return res.data.data;
        },
        onSuccess: async (_data, {id}) => {
            await queryClient.invalidateQueries({queryKey: queryKeys.banners.all});
            toastify(TOAST_TYPE.SUCCESS, id ? "Banner updated successfully" : "Banner created successfully");
            onSaveSuccess?.();
        },
        onError: (error) => {
            if (setError) {
                handleErrors(error, setError);
            } else {
                toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || "Failed to save banner");
            }
        },
    });

    const deleteBannerMutation = useMutation({
        mutationFn: async (id) => {
            await AuthenticatedAxios.delete(`/banners/${id}`);
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({queryKey: queryKeys.banners.all});
            toastify(TOAST_TYPE.SUCCESS, "Banner deleted successfully");
        },
        onError: (error) => {
            toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || "Failed to delete banner");
        },
    });

    return {saveBannerMutation, deleteBannerMutation};
};
