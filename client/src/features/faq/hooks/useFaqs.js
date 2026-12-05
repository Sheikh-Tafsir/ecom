import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";

import {AuthenticatedAxios, PublicAxios} from "@/services/http/Axios";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {handleErrors} from "@/utils/ErrorUtils";

/**
 * Fetches all FAQs ordered by display order.
 */
export const useFaqs = () =>
    useQuery({
        queryKey: queryKeys.faqs.all,
        queryFn: async () => {
            const response = await PublicAxios.get("/faqs");
            return response.data.data || [];
        },
    });

/**
 * Provides create, update, and delete mutations for FAQ management.
 */
export const useFaqMutations = ({setError, onSaveSuccess} = {}) => {
    const queryClient = useQueryClient();

    const saveFaqMutation = useMutation({
        mutationFn: async ({id, data}) => {
            if (id) {
                const res = await AuthenticatedAxios.put(`/faqs/${id}`, data);
                return res.data.data;
            }
            const res = await AuthenticatedAxios.post("/faqs", data);
            return res.data.data;
        },
        onSuccess: async (_data, {id}) => {
            await queryClient.invalidateQueries({queryKey: queryKeys.faqs.all});
            toastify(TOAST_TYPE.SUCCESS, id ? "FAQ updated successfully" : "FAQ created successfully");
            onSaveSuccess?.();
        },
        onError: (error) => {
            if (setError) {
                handleErrors(error, setError);
            } else {
                toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || "Failed to save FAQ");
            }
        },
    });

    const deleteFaqMutation = useMutation({
        mutationFn: async (id) => {
            await AuthenticatedAxios.delete(`/faqs/${id}`);
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({queryKey: queryKeys.faqs.all});
            toastify(TOAST_TYPE.SUCCESS, "FAQ deleted successfully");
        },
        onError: (error) => {
            toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || "Failed to delete FAQ");
        },
    });

    return {saveFaqMutation, deleteFaqMutation};
};
