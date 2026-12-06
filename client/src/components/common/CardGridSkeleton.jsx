import {Skeleton} from "@/components/ui/skeleton";
import {cn} from "@/lib/utils";

/**
 * Reusable card grid skeletons for storefront catalogs, wishlists, and blogs.
 */
export default function CardGridSkeleton({
    count = 8,
    gridClassName = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6 mb-12",
}) {
    return (
        <div className={gridClassName}>
            {Array.from({length: count}).map((_, index) => (
                <div
                    key={index}
                    className={cn(
                        "bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm p-4 space-y-3"
                    )}
                >
                    <Skeleton className="h-44 w-full rounded-lg"/>
                    <Skeleton className="h-4 w-3/4"/>
                    <Skeleton className="h-3.5 w-1/2"/>
                    <div className="pt-2 flex items-center justify-between gap-2">
                        <Skeleton className="h-5 w-20"/>
                        <Skeleton className="h-8 w-24 rounded-lg"/>
                    </div>
                </div>
            ))}
        </div>
    );
}
