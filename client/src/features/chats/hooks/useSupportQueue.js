import {useMemo} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useNavigate} from 'react-router-dom';
import {AuthenticatedAxios} from '@/services/http/Axios.js';
import {queryKeys} from '@/services/reactQuery/queryKeys';
import {toastify} from '@/common/toastify.js';
import {TOAST_TYPE} from '@/constants/app.constants';
import {extractApiErrorMessage} from '@/utils/ErrorUtils';
import {useDeliveryMen} from '@/features/order/hooks/useOrders';

const getErrorMessage = (err, fallback) => extractApiErrorMessage(err, fallback);

export const useSupportInbox = (filter = 'unassigned', {enabled = true} = {}) =>
    useQuery({
        queryKey: queryKeys.chats.supportInbox(filter),
        enabled,
        queryFn: async () => {
            const response = await AuthenticatedAxios.get('/chats/support/inbox', {
                params: {filter},
            });
            return response.data?.data || {chats: [], counts: {}, pagination: {}};
        },
    });

export const useAdminStaff = ({enabled = true} = {}) =>
    useQuery({
        queryKey: queryKeys.users.adminStaff,
        enabled,
        queryFn: async () => {
            const response = await AuthenticatedAxios.get('/users/staff/admins');
            return response.data?.data || [];
        },
    });

/**
 * Returns the deduplicated Store Team directory (active admins + delivery personnel),
 * optionally excluding the current user ID.
 */
export const useStoreTeamDirectory = ({enabled = true, excludeUserId = null} = {}) => {
    const {data: adminStaff = [], isLoading: isAdminsLoading} = useAdminStaff({enabled});
    const {data: deliveryStaff = [], isLoading: isDeliveryLoading} = useDeliveryMen({enabled});

    const teamDirectory = useMemo(() => {
        if (!enabled) return [];
        const byId = new Map();
        const excludedKey = excludeUserId != null ? String(excludeUserId) : null;

        adminStaff.forEach((staff) => {
            if (staff?.id && String(staff.id) !== excludedKey) {
                byId.set(String(staff.id), {...staff, roleLabel: 'Admin'});
            }
        });
        deliveryStaff.forEach((courier) => {
            if (courier?.id && String(courier.id) !== excludedKey && !byId.has(String(courier.id))) {
                byId.set(String(courier.id), {...courier, roleLabel: 'Courier'});
            }
        });
        return Array.from(byId.values());
    }, [enabled, excludeUserId, adminStaff, deliveryStaff]);

    return {
        adminStaff,
        deliveryStaff,
        teamDirectory,
        isLoading: isAdminsLoading || isDeliveryLoading,
    };
};

export const useOpenSupportChat = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({orderId = null} = {}) => {
            const response = await AuthenticatedAxios.post('/chats/support', orderId ? {orderId} : {});
            return response.data?.data;
        },
        onSuccess: async (chat) => {
            await Promise.all([
                queryClient.invalidateQueries({queryKey: queryKeys.chats.all}),
                queryClient.invalidateQueries({queryKey: ['chats', 'support-inbox']}),
                ...(chat?.id
                    ? [queryClient.invalidateQueries({queryKey: queryKeys.chats.selected(chat.id)})]
                    : []),
            ]);
            if (chat?.id) {
                navigate(`/chats/${chat.id}`);
            } else {
                navigate('/chats');
            }
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, getErrorMessage(err, 'Failed to open support chat'));
        },
    });
};

export const useSupportWorkflowActions = (chatId) => {
    const queryClient = useQueryClient();

    const invalidateSupportQueries = async (targetChatId = chatId) => {
        await Promise.all([
            queryClient.invalidateQueries({queryKey: queryKeys.chats.all}),
            queryClient.invalidateQueries({queryKey: ['chats', 'support-inbox']}),
            ...(targetChatId
                ? [queryClient.invalidateQueries({queryKey: queryKeys.chats.selected(targetChatId)})]
                : []),
        ]);
    };

    const claimMutation = useMutation({
        mutationFn: async (targetId = chatId) => {
            const response = await AuthenticatedAxios.post(`/chats/support/${targetId}/claim`);
            return response.data?.data;
        },
        onSuccess: async (data, targetId) => {
            toastify(TOAST_TYPE.SUCCESS, 'Support ticket claimed');
            await invalidateSupportQueries(data?.id || targetId || chatId);
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, getErrorMessage(err, 'Failed to claim ticket'));
            invalidateSupportQueries();
        },
    });

    const reassignMutation = useMutation({
        mutationFn: async ({targetChatId = chatId, assigneeId}) => {
            const response = await AuthenticatedAxios.post(`/chats/support/${targetChatId}/reassign`, {assigneeId});
            return response.data?.data;
        },
        onSuccess: async (data, vars) => {
            toastify(TOAST_TYPE.SUCCESS, 'Support ticket reassigned');
            await invalidateSupportQueries(data?.id || vars?.targetChatId || chatId);
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, getErrorMessage(err, 'Failed to reassign ticket'));
            invalidateSupportQueries();
        },
    });

    const closeMutation = useMutation({
        mutationFn: async (targetId = chatId) => {
            const response = await AuthenticatedAxios.post(`/chats/support/${targetId}/close`);
            return response.data?.data;
        },
        onSuccess: async (data, targetId) => {
            toastify(TOAST_TYPE.SUCCESS, 'Support ticket closed');
            await invalidateSupportQueries(data?.id || targetId || chatId);
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, getErrorMessage(err, 'Failed to close ticket'));
        },
    });

    const reopenMutation = useMutation({
        mutationFn: async (targetId = chatId) => {
            const response = await AuthenticatedAxios.post(`/chats/support/${targetId}/reopen`);
            return response.data?.data;
        },
        onSuccess: async (data, targetId) => {
            toastify(TOAST_TYPE.SUCCESS, 'Support ticket reopened');
            await invalidateSupportQueries(data?.id || targetId || chatId);
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, getErrorMessage(err, 'Failed to reopen ticket'));
        },
    });

    return {
        claimMutation,
        reassignMutation,
        closeMutation,
        reopenMutation,
    };
};

export const useResolveTargetConversation = () => {
    return useMutation({
        mutationFn: async (targetUserId) => {
            const response = await AuthenticatedAxios.post('/chats/conversations/open', {targetUserId});
            return response.data?.data;
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, getErrorMessage(err, 'Failed to open conversation'));
        },
    });
};
