import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {AuthenticatedAxios} from "@/services/http/Axios";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {handleErrors} from "@/utils/ErrorUtils";

const fetchCategories = async () => {
    const response = await AuthenticatedAxios.get("/categories");
    return response.data?.data || [];
};

export const useCategories = () =>
    useQuery({
        queryKey: queryKeys.categories.all,
        queryFn: fetchCategories,
    });

export const useCategoryMutations = ({setError, onSaveSuccess} = {}) => {
    const queryClient = useQueryClient();

    const invalidateAll = (includeProducts = false) => {
        queryClient.invalidateQueries({queryKey: queryKeys.categories.all});
        if (includeProducts) {
            queryClient.invalidateQueries({queryKey: queryKeys.products.all});
        }
    };

    const saveMutation = useMutation({
        mutationFn: async ({id, data}) => {
            const response = id
                ? await AuthenticatedAxios.put(`/categories/${id}`, data)
                : await AuthenticatedAxios.post("/categories", data);
            return response.data?.data;
        },
        onSuccess: (_data, variables) => {
            const isEdit = Boolean(variables?.id);
            invalidateAll(isEdit);
            toastify(
                TOAST_TYPE.SUCCESS,
                isEdit ? "Category updated successfully" : "Category created successfully"
            );
            onSaveSuccess?.();
        },
        onError: (err) => handleErrors(err, setError),
    });

    const deleteMutation = useMutation({
        mutationFn: async (id) => {
            const response = await AuthenticatedAxios.delete(`/categories/${id}`);
            return response.data;
        },
        onSuccess: () => {
            invalidateAll(true);
            toastify(TOAST_TYPE.SUCCESS, "Category deleted successfully");
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, err?.response?.data?.message || "Failed to delete category");
        },
    });

    return {saveMutation, deleteMutation};
};
