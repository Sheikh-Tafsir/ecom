import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {Button} from "@/components/ui/button";
import {
    Trash2,
    CircleCheck,
    Pencil,
    CircleUser,
    CirclePlus,
} from "lucide-react";
import {ALERT_TYPE} from "@/constants/app.constants";
import {cn} from "@/lib/utils";

const ICON_BUTTON_CLASS = "h-4 w-4";

const getTriggerButton = (type, icon, css, triggerLabel, triggerVariant, ariaLabel) => {
    if (icon) {
        const iconProps = {
            type: "button",
            variant: "outline",
            size: "icon-sm",
            "aria-label": ariaLabel || triggerLabel || String(type || "Confirm action"),
        };

        switch (type) {
            case ALERT_TYPE.ADD:
                return (
                    <Button {...iconProps} className={cn("border-slate-200 text-slate-700 hover:bg-slate-50", css)}>
                        <CirclePlus className={ICON_BUTTON_CLASS}/>
                    </Button>
                );
            case ALERT_TYPE.CONFIRM:
                return (
                    <Button
                        {...iconProps}
                        className={cn("border-slate-200 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700", css)}
                    >
                        <CircleCheck className={ICON_BUTTON_CLASS}/>
                    </Button>
                );
            case ALERT_TYPE.EDIT:
                return (
                    <Button
                        {...iconProps}
                        className={cn("border-slate-200 text-blue-600 hover:bg-blue-50 hover:text-blue-700", css)}
                    >
                        <Pencil className={ICON_BUTTON_CLASS}/>
                    </Button>
                );
            case ALERT_TYPE.DELETE:
                return (
                    <Button
                        {...iconProps}
                        className={cn("border-slate-200 text-red-600 hover:bg-red-50 hover:text-red-700", css)}
                    >
                        <Trash2 className={ICON_BUTTON_CLASS}/>
                    </Button>
                );
            default:
                return (
                    <Button {...iconProps} className={cn("border-slate-200 text-slate-700 hover:bg-slate-50", css)}>
                        <CircleUser className={ICON_BUTTON_CLASS}/>
                    </Button>
                );
        }
    }

    const defaultLabel = triggerLabel || (type === ALERT_TYPE.DELETE ? "Delete" : "Confirm");
    const defaultVariant = triggerVariant || (type === ALERT_TYPE.DELETE ? "destructive" : "default");

    return (
        <Button type="button" variant={defaultVariant} className={cn("rounded-lg", css)}>
            {defaultLabel}
        </Button>
    );
};

const getTitle = (type, title) => {
    if (title) return title;
    if (type === ALERT_TYPE.DELETE) return "Confirm Deletion";
    return "Confirm Action";
};

const getDescription = (type) => {
    if (type == ALERT_TYPE.DELETE) {
        return "This action cannot be undone. It will permanently delete the item.";
    }
    return "";
};

const getStyle = (type) => {
    if (type == ALERT_TYPE.DELETE) return "bg-red-600 hover:bg-red-700 text-white";
    return "bg-blue-600 hover:bg-blue-700 text-white";
};

// Alert choose to proceed or cancel
export function AlertAction({
    onConfirm,
    title,
    description,
    type,
    icon,
    css,
    triggerLabel,
    confirmLabel,
    triggerVariant,
    ariaLabel,
}) {
    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                {getTriggerButton(type, icon, css, triggerLabel, triggerVariant, ariaLabel)}
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{getTitle(type, title)}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {description || getDescription(type)}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={onConfirm} className={getStyle(type)}>
                        {confirmLabel || type}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
