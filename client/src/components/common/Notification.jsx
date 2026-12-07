import {useEffect, useState} from "react";
import {Link} from "react-router-dom";
import {X} from "lucide-react";
import {motion, AnimatePresence} from "framer-motion";
import {Alert, AlertDescription} from "@/components/ui/alert";
import {Button} from "@/components/ui/button";
import {cn} from "@/lib/utils";
import {
    getNotificationAccent,
    isSafeInternalLink,
    normalizeNotificationType,
} from "@/features/notifications/notificationUtils";

export function Notification({notification, onClose}) {
    const [isOpen, setIsOpen] = useState(true);
    const normalizedType = normalizeNotificationType(notification.type);
    const isPersistent = normalizedType === "error" || normalizedType === "warning";
    const hasSafeLink = isSafeInternalLink(notification.link);
    const safeLink = hasSafeLink ? notification.link.trim() : null;

    useEffect(() => {
        if (isPersistent) {
            return;
        }

        const timer = setTimeout(() => {
            setIsOpen(false);
            onClose();
        }, 5000); // auto-close after 5s

        return () => clearTimeout(timer);
    }, [isPersistent, onClose]);

    const colorStyle = getNotificationAccent(notification.type).toastBg;

    const handleClose = () => {
        setIsOpen(false);
        onClose();
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{opacity: 0, y: 10}}
                    animate={{opacity: 1, y: 0}}
                    exit={{opacity: 0, y: -10}}
                    transition={{duration: 0.2}}
                >
                    <Alert
                        className={cn("w-[280px] max-w-[calc(100vw-2rem)] text-white flex items-center justify-between gap-2 px-4 rounded-lg shadow-md", colorStyle)}>
                        <div className="my-auto min-w-0 flex-1 space-y-1">
                            <AlertDescription className="break-words">{notification.message}</AlertDescription>
                            {safeLink && (
                                <Link
                                    to={safeLink}
                                    onClick={handleClose}
                                    className="inline-block text-xs font-semibold underline underline-offset-2 text-white/95 hover:text-white"
                                >
                                    View →
                                </Link>
                            )}
                        </div>
                        <Button
                            size="icon"
                            variant="outline"
                            aria-label="Dismiss notification"
                            className="my-auto w-6 h-6 shrink-0"
                            onClick={handleClose}
                        >
                            <X className="text-blue-600"/>
                        </Button>
                    </Alert>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
