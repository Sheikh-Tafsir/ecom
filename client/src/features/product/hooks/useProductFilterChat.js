import {useCallback, useRef, useState} from "react";
import {useMutation} from "@tanstack/react-query";
import {PublicAxios} from "@/services/http/Axios";
import {TOAST_TYPE} from "@/constants/app.constants";
import {ALL_SELECTED} from "@/utils/PaginationUtils";
import {toastify} from "@/common/toastify.js";

const WELCOME_MESSAGE = {
    id: "welcome",
    role: "assistant",
    content:
        "Ask me about products, occasions (e.g., \"for a festive season show shirt\"), store FAQs, or describe filters like \"wireless headphones under ৳3000 with 4+ stars\".",
    appliedLabels: [],
};

const toNullableNumber = (value) => {
    if (value === "" || value == null) return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
};

const normalizeFiltersPayload = (filters) => {
    if (!filters) return null;
    return {
        search: filters.search?.trim() || null,
        category: filters.category && filters.category !== ALL_SELECTED ? filters.category : null,
        sort: filters.sort || null,
        minPrice: toNullableNumber(filters.minPrice),
        maxPrice: toNullableNumber(filters.maxPrice),
        minRating:
            filters.minRating && filters.minRating !== ALL_SELECTED
                ? toNullableNumber(filters.minRating)
                : null,
        inStock: filters.inStock === true || filters.inStock === "true" ? true : null,
    };
};

export const useProductFilterChat = ({currentFilters, onApplyFilters}) => {
    const [messages, setMessages] = useState([WELCOME_MESSAGE]);
    const [autoApply, setAutoApply] = useState(true);

    const latestFiltersRef = useRef(currentFilters);
    latestFiltersRef.current = currentFilters;

    const latestApplyRef = useRef(onApplyFilters);
    latestApplyRef.current = onApplyFilters;

    const autoApplyRef = useRef(autoApply);
    autoApplyRef.current = autoApply;

    const mutation = useMutation({
        mutationFn: async (text) => {
            const response = await PublicAxios.post("/products/assistant/filter", {
                message: text,
                currentFilters: normalizeFiltersPayload(latestFiltersRef.current),
            });
            return response.data?.data;
        },
        onSuccess: (data) => {
            const shouldApply = data?.applyFilters !== false && Boolean(data?.filters);
            const assistantMsg = {
                id: `assistant-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                role: "assistant",
                content: data?.reply || "Updated catalog filter suggestions.",
                filters: shouldApply ? data.filters : null,
                appliedLabels: Array.isArray(data?.appliedLabels) ? data.appliedLabels : [],
                matchingCount: data?.matchingCount ?? 0,
                usedAi: Boolean(data?.usedAi),
            };
            setMessages((prev) => [...prev, assistantMsg]);

            if (autoApplyRef.current && shouldApply) {
                latestApplyRef.current?.(data.filters);
            }
        },
        onError: (err) => {
            const msg = err?.response?.data?.message || "Unable to process filter query right now.";
            toastify(TOAST_TYPE.ERROR, msg);
            setMessages((prev) => [
                ...prev,
                {
                    id: `error-${Date.now()}`,
                    role: "assistant",
                    content: "Sorry, I couldn't parse that right now. Try phrasing with keywords, price, rating, or category.",
                    appliedLabels: [],
                    isError: true,
                },
            ]);
        },
    });

    const sendMessage = useCallback((rawText) => {
        const trimmed = (rawText || "").trim();
        if (!trimmed || mutation.isPending) return;

        setMessages((prev) => [
            ...prev,
            {
                id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                role: "user",
                content: trimmed,
                appliedLabels: [],
            },
        ]);

        mutation.mutate(trimmed);
    }, [mutation]);

    const clearConversation = useCallback(() => {
        setMessages([WELCOME_MESSAGE]);
    }, []);

    return {
        messages,
        isPending: mutation.isPending,
        autoApply,
        setAutoApply,
        sendMessage,
        clearConversation,
    };
};
