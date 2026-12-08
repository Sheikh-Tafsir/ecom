import {cn} from "@/lib/utils";

/**
 * Shared empty state for tables, card grids, and detail panels.
 */
export function EmptyState({
    icon: Icon,
    title,
    description,
    action,
    variant = "card",
    className,
    iconWrapperClassName,
}) {
    return (
        <div
            className={cn(
                "flex flex-col items-center justify-center text-center gap-2 text-slate-500",
                variant === "card" && "bg-white rounded-xl border border-slate-200 shadow-sm py-16 px-4",
                className
            )}
        >
            {Icon && (
                <div className={cn("w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center mb-1 text-slate-400", iconWrapperClassName)}>
                    <Icon className="w-5 h-5"/>
                </div>
            )}
            {title && <p className="text-sm font-medium text-slate-700">{title}</p>}
            {description && <p className="text-xs text-slate-500 max-w-sm">{description}</p>}
            {action && <div className="mt-3">{action}</div>}
        </div>
    );
}

export default EmptyState;
