import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {AuthenticatedAxios} from "@/services/http/Axios";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {extractApiErrorMessage} from "@/utils/ErrorUtils";

export const useNotifications = ({page = 0, size = 15, enabled = true} = {}) =>
    useQuery({
        enabled,
        queryKey: queryKeys.notifications.list(page),
        queryFn: async () => {
            const response = await AuthenticatedAxios.get("/notifications", {
                params: {page, size},
            });
            return response.data?.data;
        },
    });

export const useUnreadNotificationCount = ({enabled = true} = {}) =>
    useQuery({
        enabled,
        queryKey: queryKeys.notifications.unreadCount,
        queryFn: async () => {
            const response = await AuthenticatedAxios.get("/notifications/unread-count");
            return response.data?.data?.unreadCount ?? 0;
        },
    });

export const useMarkNotificationRead = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id) => {
            const response = await AuthenticatedAxios.patch(`/notifications/${id}/read`);
            return response.data?.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: queryKeys.notifications.all});
        },
    });
};

export const useMarkAllNotificationsRead = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async () => {
            const response = await AuthenticatedAxios.patch("/notifications/read-all");
            return response.data?.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: queryKeys.notifications.all});
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, extractApiErrorMessage(err, "Failed to mark notifications as read"));
        },
    });
};
