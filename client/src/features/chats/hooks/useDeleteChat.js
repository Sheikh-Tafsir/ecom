import {useNavigate, useParams} from "react-router-dom";
import {useMutation, useQueryClient} from "@tanstack/react-query";
import {AuthenticatedAxios} from "@/services/http/Axios.js";
import {TOAST_TYPE} from "@/constants/app.constants";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {toastify} from "@/common/toastify.js";

export const useDeleteChat = ({onSuccess} = {}) => {
    const {id: activeChatId} = useParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (chatId) => {
            const response = await AuthenticatedAxios.delete(`/chats/${chatId}`);
            return response.data;
        },
        onSuccess: (_data, chatId) => {
            queryClient.invalidateQueries({queryKey: queryKeys.chats.all});
            queryClient.removeQueries({queryKey: queryKeys.chats.selected(chatId)});
            toastify(TOAST_TYPE.SUCCESS, "Conversation removed");
            onSuccess?.(chatId);
            if (String(activeChatId) === String(chatId)) {
                navigate("/chats", {replace: true});
            }
        },
        onError: (err) => {
            toastify(TOAST_TYPE.ERROR, err?.response?.data?.message || "Failed to delete conversation");
        },
    });
};
