import {Loader2} from "lucide-react"

import {Button} from "@/components/ui/button"
import {cn} from "@/lib/utils"

export function ButtonLoading({css, className}) {
    return (
        <Button disabled className={cn("w-full", css, className)}>
            <Loader2 className="animate-spin"/>
            Please wait
        </Button>
    )
}