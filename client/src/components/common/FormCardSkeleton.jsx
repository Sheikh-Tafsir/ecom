import {Skeleton} from "@/components/ui/skeleton";
import {Card, CardContent, CardFooter, CardHeader} from "@/components/ui/card";
import {BackButton} from "@/components/common/BackButton";
import {cn} from "@/lib/utils";

/**
 * Shared inline page skeleton for profile, role, user, and product form screens.
 */
export default function FormCardSkeleton({
    backUrl,
    backLabel = "Back",
    maxWidthClass = "max-w-4xl",
    showAvatar = false,
    fields = 3,
}) {
    return (
        <div className="bg-slate-50 min-h-screen">
            <div className={cn("w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-8 space-y-4", maxWidthClass)}>
                {backUrl && <BackButton url={backUrl} label={backLabel}/>}

                <div className="space-y-2">
                    <Skeleton className="h-8 w-56"/>
                    <Skeleton className="h-4 w-80 max-w-full"/>
                </div>

                <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                    <CardHeader className="bg-white border-b border-slate-200 p-6">
                        {showAvatar ? (
                            <div className="flex flex-col sm:flex-row items-center gap-5">
                                <Skeleton className="w-16 h-16 rounded-full shrink-0"/>
                                <div className="space-y-2 flex-1 w-full">
                                    <Skeleton className="h-6 w-48 mx-auto sm:mx-0"/>
                                    <div className="flex gap-2 justify-center sm:justify-start">
                                        <Skeleton className="h-5 w-20 rounded-md"/>
                                        <Skeleton className="h-5 w-24 rounded-md"/>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <Skeleton className="h-5 w-40"/>
                                <Skeleton className="h-3.5 w-64 max-w-full"/>
                            </div>
                        )}
                    </CardHeader>

                    <CardContent className="p-6 space-y-5">
                        {Array.from({length: fields}).map((_, idx) => (
                            <div key={idx} className="space-y-2">
                                <Skeleton className="h-4 w-28"/>
                                <Skeleton className={idx === fields - 1 ? "h-24 w-full rounded-lg" : "h-10 w-full rounded-lg"}/>
                            </div>
                        ))}
                    </CardContent>

                    <CardFooter className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex justify-end gap-3">
                        <Skeleton className="h-9 w-24 rounded-lg"/>
                        <Skeleton className="h-9 w-32 rounded-lg"/>
                    </CardFooter>
                </Card>
            </div>
        </div>
    );
}
