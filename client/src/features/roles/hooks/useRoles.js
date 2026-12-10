import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {useNavigate} from "react-router-dom";

import {AuthenticatedAxios} from "@/services/http/Axios";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {handleErrors} from "@/utils/ErrorUtils";

export const SYSTEM_ROLE_NAMES = new Set(["Super Admin", "Admin", "Delivery Man", "User"]);

const fetchRoles = async () => {
    const response = await AuthenticatedAxios.get("/roles");
    return Array.isArray(response.data?.data) ? response.data.data : [];
};

const fetchPermissions = async () => {
    const response = await AuthenticatedAxios.get("/roles/permissions");
    return Array.isArray(response.data?.data) ? response.data.data : [];
};

const fetchRole = async (id) => {
    const response = await AuthenticatedAxios.get(`/roles/${id}`);
    return response.data.data;
};

/**
 * Queries all roles in the system.
 */
export const useRolesList = () =>
    useQuery({
        queryKey: queryKeys.roles.all,
        queryFn: fetchRoles,
    });

/**
 * Queries available permission identifiers from the backend.
 */
export const useRolePermissions = () =>
    useQuery({
        queryKey: [...queryKeys.roles.all, "permissions"],
        queryFn: fetchPermissions,
    });

/**
 * Queries a single role by ID.
 */
export const useRoleDetails = (id) =>
    useQuery({
        enabled: Boolean(id),
        queryKey: queryKeys.roles.detail(id),
        queryFn: () => fetchRole(id),
    });

/**
 * Provides create/update/delete role mutations with automatic cache invalidation.
 */
export const useRoleMutations = ({roleId, setError, redirectOnSave = false} = {}) => {
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    const saveRole = useMutation({
        mutationFn: async (data) => {
            if (roleId) {
                const res = await AuthenticatedAxios.put(`/roles/${roleId}`, data);
                return res.data.data;
            }
            const res = await AuthenticatedAxios.post("/roles", data);
            return res.data.data;
        },
        onSuccess: async () => {
            toastify(TOAST_TYPE.SUCCESS, `Role ${roleId ? "updated" : "created"} successfully`);
            await queryClient.invalidateQueries({queryKey: queryKeys.roles.all});
            if (roleId) {
                await queryClient.invalidateQueries({queryKey: queryKeys.roles.detail(roleId)});
            }
            if (redirectOnSave) {
                navigate("/roles", {replace: true});
            }
        },
        onError: (error) => {
            toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || "Failed to save role");
            if (setError) {
                handleErrors(error, setError);
            }
        },
    });

    const deleteRole = useMutation({
        mutationFn: (id) => AuthenticatedAxios.delete(`/roles/${id}`),
        onSuccess: async () => {
            toastify(TOAST_TYPE.SUCCESS, "Role deleted successfully");
            await queryClient.invalidateQueries({queryKey: queryKeys.roles.all});
        },
        onError: (error) => {
            toastify(TOAST_TYPE.ERROR, error?.response?.data?.message || "Failed to delete role");
        },
    });

    return {saveRole, deleteRole};
};
