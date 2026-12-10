import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {useNavigate} from "react-router-dom";

import {AuthenticatedAxios} from "@/services/http/Axios";
import {createListFetcher} from "@/services/api";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {ALL_SELECTED} from "@/utils/PaginationUtils";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {handleErrors} from "@/utils/ErrorUtils";

export const fetchUsers = createListFetcher("/users", {
    mapParams: (p) => ({
        name: p.name || undefined,
        role: p.role == ALL_SELECTED ? undefined : p.role,
        status: p.status == ALL_SELECTED ? undefined : p.status,
    }),
});

const fetchUser = async (id) => {
    const response = await AuthenticatedAxios.get(`/users/${id}`);
    return response.data.data;
};

const fetchRoles = async () => {
    const response = await AuthenticatedAxios.get("/roles");
    const rows = response.data?.data;
    return Array.isArray(rows) ? rows : [];
};

/**
 * Fetches available roles for user filtering and role assignment.
 */
export const useAvailableRoles = () =>
    useQuery({
        queryKey: queryKeys.roles.all,
        queryFn: fetchRoles,
    });

/**
 * Fetches a single user's profile and role details by ID.
 */
export const useUserDetails = (id) =>
    useQuery({
        enabled: Boolean(id),
        queryKey: queryKeys.users.detail(id),
        queryFn: () => fetchUser(id),
    });

/**
 * Provides mutations for updating user roles/status and banning/deleting users.
 */
export const useUserMutations = ({userId, setError, redirectOnSave = false, redirectOnDelete = false} = {}) => {
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    const invalidateUserQueries = async (targetId) => {
        await queryClient.invalidateQueries({queryKey: queryKeys.users.all});
        if (targetId) {
            await queryClient.invalidateQueries({queryKey: queryKeys.users.detail(targetId)});
        }
    };

    const updateUser = useMutation({
        mutationFn: ({id = userId, roles, status}) =>
            AuthenticatedAxios.put(`/users/${id}`, {
                ...(roles ? {roles} : {}),
                ...(status ? {status} : {}),
            }),
        onSuccess: async (_res, variables) => {
            const targetId = variables?.id || userId;
            toastify(TOAST_TYPE.SUCCESS, "User updated successfully");
            await invalidateUserQueries(targetId);
            if (redirectOnSave && targetId) {
                navigate(`/users/${targetId}`);
            }
        },
        onError: (error) => {
            toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || "Failed to update user");
            if (setError) {
                handleErrors(error, setError);
            }
        },
    });

    const deleteUser = useMutation({
        mutationFn: (id = userId) => AuthenticatedAxios.delete(`/users/${id}`),
        onSuccess: async (_res, id) => {
            const targetId = id || userId;
            toastify(TOAST_TYPE.SUCCESS, "User banned successfully");
            await invalidateUserQueries(targetId);
            if (redirectOnDelete) {
                navigate("/users", {replace: true});
            }
        },
        onError: (error) => {
            toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || "Failed to ban user");
            if (setError) {
                handleErrors(error, setError);
            }
        },
    });

    return {updateUser, deleteUser};
};
