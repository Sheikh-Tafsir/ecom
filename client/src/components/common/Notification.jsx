import {useEffect, useState} from "react";
import {X} from "lucide-react";
import {motion, AnimatePresence} from "framer-motion";
import {Alert, AlertDescription} from "@/components/ui/alert";
import {Button} from "@/components/ui/button";
import {TOAST_TYPE} from "@/constants/app.constants";
import {cn} from "@/lib/utils";

export function Notification({notification, onClose}) {
    const [isOpen, setIsOpen] = useState(true);
    const normalizedType = String(notification.type || "").toLowerCase();
    const isPersistent = normalizedType === TOAST_TYPE.ERROR
        || normalizedType === TOAST_TYPE.WARNING
        || normalizedType === "warning";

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

    const colorStyle =
        normalizedType === TOAST_TYPE.ERROR
            ? "bg-red-500"
            : normalizedType === TOAST_TYPE.WARNING || normalizedType === "warning"
                ? "bg-amber-500"
                : normalizedType === TOAST_TYPE.SUCCESS
                    ? "bg-green-500"
                    : "bg-blue-500";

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
                        className={cn("w-[250px] max-w-[calc(100vw-2rem)] text-white flex items-center justify-between gap-2 px-4 rounded-lg shadow-md", colorStyle)}>
                        <div className="my-auto min-w-0 flex-1">
                            <AlertDescription className="break-words">{notification.message}</AlertDescription>
                        </div>
                        <Button
                            size="icon"
                            variant="outline"
                            className="my-auto w-6 h-6 shrink-0"
                            onClick={() => {
                                setIsOpen(false);
                                onClose();
                            }}
                        >
                            <X className="text-blue-600"/>
                        </Button>
                    </Alert>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
