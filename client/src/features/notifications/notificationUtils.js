import { TOAST_TYPE } from "@/constants/app.constants";

/**
 * Validates that a notification link is a safe relative internal route.
 * Rejects external protocols, protocol-relative URLs (//), backslashes, whitespace, and control chars.
 */
export const isSafeInternalLink = (link) => {
    if (typeof link !== "string") return false;
    const trimmed = link.trim();
    if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
        return false;
    }
    for (let i = 0; i < trimmed.length; i += 1) {
        const code = trimmed.charCodeAt(i);
        if (code <= 0x1f || code === 0x7f || /\s/.test(trimmed[i])) {
            return false;
        }
    }
    return true;
};

export const isNotificationRead = (item) =>
    Boolean(item?.read ?? item?.isRead ?? item?.readAt);

export const normalizeNotificationType = (type) => {
    const normalized = String(type || "").trim().toLowerCase();
    if (normalized === TOAST_TYPE.ERROR || normalized === "error") return "error";
    if (normalized === TOAST_TYPE.WARNING || normalized === "warning" || normalized === "warn") return "warning";
    if (normalized === TOAST_TYPE.SUCCESS || normalized === "success") return "success";
    return "info";
};

export const NOTIFICATION_ACCENTS = {
    error: {
        toastBg: "bg-red-500",
        dot: "bg-red-500",
        badge: "bg-red-50 text-red-700 border-red-200",
        label: "Alert",
    },
    warning: {
        toastBg: "bg-amber-500",
        dot: "bg-amber-500",
        badge: "bg-amber-50 text-amber-700 border-amber-200",
        label: "Notice",
    },
    success: {
        toastBg: "bg-green-500",
        dot: "bg-emerald-500",
        badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
        label: "Success",
    },
    info: {
        toastBg: "bg-blue-500",
        dot: "bg-blue-500",
        badge: "bg-blue-50 text-blue-700 border-blue-200",
        label: "Update",
    },
};

export const getNotificationAccent = (type) =>
    NOTIFICATION_ACCENTS[normalizeNotificationType(type)];
