import {Loader2} from "lucide-react";

import {Button} from "@/components/ui/button";
import {cn} from "@/lib/utils";

export function ButtonLoading({
    css,
    className,
    variant = "default",
    size = "default",
    label = "Please wait",
}) {
    return (
        <Button
            type="button"
            variant={variant}
            size={size}
            disabled
            className={cn("rounded-lg", css, className)}
        >
            <Loader2 className="animate-spin"/>
            {label}
        </Button>
    );
}