import {Skeleton} from "@/components/ui/skeleton";

/**
 * Lightweight content-area skeleton used by route Suspense boundaries and auth guard checks
 * while keeping navigation chrome responsive.
 */
export function PageContentSkeleton() {
    return (
        <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-8 space-y-6">
            <div className="space-y-2">
                <Skeleton className="h-8 w-56"/>
                <Skeleton className="h-4 w-80 max-w-full"/>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({length: 6}).map((_, idx) => (
                    <div key={idx} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-sm">
                        <Skeleton className="h-40 w-full rounded-lg"/>
                        <Skeleton className="h-5 w-3/4"/>
                        <Skeleton className="h-4 w-1/2"/>
                    </div>
                ))}
            </div>
        </div>
    );
}

/**
 * Full-viewport initial app bootstrap skeleton while checking auth session or loading a root route chunk.
 */
export function AppBootstrapSkeleton() {
    return (
        <div className="min-h-screen bg-slate-50 flex flex-col">
            <div className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-10 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <Skeleton className="h-9 w-9 rounded-lg"/>
                    <Skeleton className="h-5 w-24"/>
                </div>
                <div className="hidden lg:flex items-center gap-4">
                    <Skeleton className="h-4 w-16"/>
                    <Skeleton className="h-4 w-16"/>
                    <Skeleton className="h-4 w-20"/>
                    <Skeleton className="h-8 w-20 rounded-lg"/>
                </div>
            </div>
            <main className="flex-1">
                <PageContentSkeleton/>
            </main>
        </div>
    );
}
