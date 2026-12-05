import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";

import {AuthenticatedAxios, PublicAxios} from "@/services/http/Axios";
import {createListFetcher} from "@/services/api";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {handleErrors} from "@/utils/ErrorUtils";

export const getPublishedBlogs = createListFetcher("/blogs/published", {
    isPublic: true,
    mapParams: (p) => ({
        search: p.search || undefined,
    }),
});

/**
 * Fetches a single blog article by its title slug.
 */
export const useBlogByTitle = (title) =>
    useQuery({
        enabled: Boolean(title),
        queryKey: [...queryKeys.blogs.all, "detail", title],
        queryFn: async () => {
            const response = await PublicAxios.get(`/blogs/${encodeURIComponent(title)}`);
            return response.data.data;
        },
        retry: false,
    });

/**
 * Fetches paginated admin blog posts filtered by search query and sort order.
 */
export const useAdminBlogs = ({search = "", sort = "createdAt,DESC"} = {}) =>
    useQuery({
        queryKey: queryKeys.blogs.list({scope: "admin", search, sort}),
        queryFn: async () => {
            const response = await AuthenticatedAxios.get("/blogs", {
                params: {
                    size: 100,
                    search: search || undefined,
                    sort,
                },
            });
            return response.data.data;
        },
    });

/**
 * Provides create, update, and delete mutations for blog post management.
 */
export const useBlogMutations = ({setError, onSaveSuccess} = {}) => {
    const queryClient = useQueryClient();

    const saveBlogMutation = useMutation({
        mutationFn: async ({id, data}) => {
            if (id) {
                const res = await AuthenticatedAxios.put(`/blogs/${id}`, data);
                return res.data.data;
            }
            const res = await AuthenticatedAxios.post("/blogs", data);
            return res.data.data;
        },
        onSuccess: async (_data, {id}) => {
            await queryClient.invalidateQueries({queryKey: queryKeys.blogs.all});
            toastify(TOAST_TYPE.SUCCESS, id ? "Blog post updated successfully" : "Blog post created successfully");
            onSaveSuccess?.();
        },
        onError: (error) => {
            if (setError) {
                handleErrors(error, setError);
            } else {
                toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || "Failed to save blog post");
            }
        },
    });

    const deleteBlogMutation = useMutation({
        mutationFn: async (id) => {
            await AuthenticatedAxios.delete(`/blogs/${id}`);
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({queryKey: queryKeys.blogs.all});
            toastify(TOAST_TYPE.SUCCESS, "Blog post deleted successfully");
        },
        onError: (error) => {
            toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || "Failed to delete blog post");
        },
    });

    return {saveBlogMutation, deleteBlogMutation};
};
