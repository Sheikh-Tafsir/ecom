import {useEffect, useRef, useState} from "react";
import {Skeleton} from "@/components/ui/skeleton";
import {optimizeImageUrl} from "@/utils/DisplayUtils";
import {cn} from "@/lib/utils";

/**
 * Image element wrapped with an aspect-matched skeleton placeholder that fades out once decoded,
 * with optional Cloudinary width optimization and safe fallback handling.
 */
export default function ImageWithSkeleton({
    src,
    alt,
    width,
    fallback = "/placeholder.svg",
    className,
    containerClassName,
    skeletonClassName,
    loading = "lazy",
    decoding = "async",
    ...props
}) {
    const imgRef = useRef(null);
    const [loaded, setLoaded] = useState(false);
    const [failed, setFailed] = useState(false);

    const candidateSrc = width ? optimizeImageUrl(src, width) : src;
    const effectiveSrc = failed ? fallback : (candidateSrc || fallback);

    useEffect(() => {
        setFailed(false);
        if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
            setLoaded(true);
        } else {
            setLoaded(false);
        }
    }, [candidateSrc]);

    return (
        <div className={cn("relative overflow-hidden bg-slate-100", containerClassName)}>
            {!loaded && (
                <Skeleton className={cn("absolute inset-0 h-full w-full rounded-none", skeletonClassName)}/>
            )}
            <img
                ref={imgRef}
                src={effectiveSrc}
                alt={alt}
                loading={loading}
                decoding={decoding}
                onLoad={() => setLoaded(true)}
                onError={() => {
                    if (!failed && effectiveSrc !== fallback) {
                        setFailed(true);
                    } else {
                        setLoaded(true);
                    }
                }}
                className={cn(
                    "transition-opacity duration-300",
                    loaded ? "opacity-100" : "opacity-0",
                    className
                )}
                {...props}
            />
        </div>
    );
}
