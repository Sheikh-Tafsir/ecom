import {useState} from "react";
import {useNavigate} from "react-router-dom";
import {Bell, CheckCheck} from "lucide-react";

import {Button} from "@/components/ui/button.jsx";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.jsx";
import {Skeleton} from "@/components/ui/skeleton";
import {cn} from "@/lib/utils";
import {getTimeAgo} from "@/utils/DateUtils";
import {
    useMarkAllNotificationsRead,
    useMarkNotificationRead,
    useNotifications,
    useUnreadNotificationCount,
} from "@/features/notifications/hooks/useNotifications";
import {
    getNotificationAccent,
    isNotificationRead,
    isSafeInternalLink,
} from "@/features/notifications/notificationUtils";

const extractNotificationItems = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.content)) return data.content;
    if (Array.isArray(data?.notifications)) return data.notifications;
    return [];
};

export default function NotificationBell() {
    const [open, setOpen] = useState(false);
    const navigate = useNavigate();

    const {data: unreadCount = 0} = useUnreadNotificationCount();
    const {
        data: notificationData,
        isLoading: isNotificationsLoading,
        isError: isNotificationsError,
    } = useNotifications({page: 0, size: 15, enabled: open});

    const markReadMutation = useMarkNotificationRead();
    const markAllMutation = useMarkAllNotificationsRead();

    const notifications = extractNotificationItems(notificationData);
    const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);

    const handleNotificationSelect = (item) => {
        if (!item) return;

        if (!isNotificationRead(item) && item.id) {
            markReadMutation.mutate(item.id);
        }

        if (isSafeInternalLink(item.link)) {
            setOpen(false);
            navigate(item.link.trim());
        }
    };

    return (
        <DropdownMenu open={open} onOpenChange={setOpen}>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Notifications"
                    className="relative p-2 h-9 w-9 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                >
                    <Bell className="h-5 w-5"/>
                    {unreadCount > 0 && (
                        <span
                            className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-blue-600 text-white text-[10px] font-semibold flex items-center justify-center rounded-full leading-none"
                        >
                            {badgeText}
                        </span>
                    )}
                </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
                align="end"
                className="w-80 sm:w-96 p-0 rounded-xl border-slate-200 shadow-lg bg-white"
            >
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">Notifications</h3>
                        {unreadCount > 0 && (
                            <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                                {badgeText}
                            </span>
                        )}
                    </div>
                    {unreadCount > 0 && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={markAllMutation.isPending}
                            onClick={() => markAllMutation.mutate()}
                            className="h-7 px-2 text-xs font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                        >
                            <CheckCheck className="w-3.5 h-3.5 mr-1"/>
                            {markAllMutation.isPending ? "Marking..." : "Mark all read"}
                        </Button>
                    )}
                </div>

                <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100">
                    {isNotificationsLoading ? (
                        <div className="p-3 space-y-2.5" aria-label="Loading notifications">
                            {Array.from({length: 3}).map((_, idx) => (
                                <div key={idx} className="flex items-start gap-3 p-2">
                                    <Skeleton className="h-2.5 w-2.5 rounded-full mt-1.5 shrink-0"/>
                                    <div className="flex-1 space-y-1.5">
                                        <Skeleton className="h-3.5 w-full"/>
                                        <Skeleton className="h-3 w-20"/>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : isNotificationsError ? (
                        <div className="py-8 px-4 text-center">
                            <p className="text-sm font-medium text-slate-700">Could not load notifications</p>
                            <p className="text-xs text-slate-400 mt-1">Please try again in a moment.</p>
                        </div>
                    ) : notifications.length === 0 ? (
                        <div className="py-10 px-4 text-center flex flex-col items-center gap-2">
                            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center">
                                <Bell className="w-5 h-5 text-slate-400"/>
                            </div>
                            <p className="text-sm font-medium text-slate-700">No notifications yet</p>
                            <p className="text-xs text-slate-400">Order and support updates will appear here.</p>
                        </div>
                    ) : (
                        notifications.map((item, idx) => {
                            const isRead = isNotificationRead(item);
                            const accent = getNotificationAccent(item.type);
                            const hasSafeLink = isSafeInternalLink(item.link);

                            return (
                                <DropdownMenuItem
                                    key={item.id ?? idx}
                                    onSelect={() => handleNotificationSelect(item)}
                                    className={cn(
                                        "flex items-start gap-3 px-4 py-3 rounded-none cursor-pointer focus:bg-slate-50",
                                        !isRead && "bg-blue-50/40"
                                    )}
                                >
                                    <span
                                        aria-label={isRead ? "Read" : "Unread"}
                                        className={cn(
                                            "w-2 h-2 rounded-full shrink-0 mt-1.5",
                                            !isRead ? accent.dot : "bg-transparent"
                                        )}
                                    />
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span
                                                className={cn(
                                                    "inline-flex items-center text-[10px] font-medium px-1.5 py-0.5 rounded border",
                                                    accent.badge
                                                )}
                                            >
                                                {accent.label}
                                            </span>
                                            <span className="text-[11px] text-slate-400">
                                                {getTimeAgo(item.createdAt)}
                                            </span>
                                        </div>
                                        <p
                                            className={cn(
                                                "text-xs leading-relaxed break-words",
                                                !isRead ? "font-medium text-slate-900" : "text-slate-600"
                                            )}
                                        >
                                            {item.message}
                                        </p>
                                        {hasSafeLink && (
                                            <span className="inline-block text-[11px] font-medium text-blue-600">
                                                View →
                                            </span>
                                        )}
                                    </div>
                                </DropdownMenuItem>
                            );
                        })
                    )}
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
