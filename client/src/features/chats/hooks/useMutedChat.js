import {useEffect, useState} from "react";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";

const MUTED_CHATS_STORAGE_KEY = "muted_chats";

const getMutedChatIds = () => {
    try {
        const parsed = JSON.parse(localStorage.getItem(MUTED_CHATS_STORAGE_KEY) || "[]");
        return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
        return [];
    }
};

export const useMutedChat = (chatId, chatName) => {
    const [isMuted, setIsMuted] = useState(() => (chatId ? getMutedChatIds().includes(String(chatId)) : false));

    useEffect(() => {
        setIsMuted(chatId ? getMutedChatIds().includes(String(chatId)) : false);
    }, [chatId]);

    const toggleMute = () => {
        if (!chatId) return;
        const key = String(chatId);
        const current = getMutedChatIds();
        const nextMuted = !isMuted;
        const updated = nextMuted
            ? Array.from(new Set([...current, key]))
            : current.filter((item) => item !== key);

        try {
            localStorage.setItem(MUTED_CHATS_STORAGE_KEY, JSON.stringify(updated));
        } catch {
            // Ignore localStorage quota/privacy errors
        }

        setIsMuted(nextMuted);
        toastify(
            TOAST_TYPE.INFO,
            nextMuted ? `Notifications muted for ${chatName}` : `Notifications enabled for ${chatName}`
        );
    };

    return {isMuted, toggleMute};
};
