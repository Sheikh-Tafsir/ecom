import {Avatar, AvatarFallback, AvatarImage} from "@/components/ui/avatar";
import {cn} from "@/lib/utils";
import {alt, getUserInitials, optimizeImageUrl} from "@/utils/DisplayUtils";

const SIZE_CLASSES = {
    xs: "h-6 w-6 text-[10px]",
    sm: "h-7 w-7 text-xs",
    md: "h-8 w-8 text-xs",
    lg: "h-10 w-10 text-sm",
    xl: "h-16 w-16 text-lg",
};

/**
 * Shared user/courier avatar with CDN thumbnail sizing and high-contrast initials fallback.
 */
export function UserAvatar({
    name,
    image,
    size = "md",
    className,
    fallbackClassName,
}) {
    const cleanedImage = typeof image === "string" ? image.trim() : "";
    const imageSrc = cleanedImage ? optimizeImageUrl(cleanedImage, 128) : undefined;

    return (
        <Avatar className={cn("shrink-0 border border-slate-200 bg-slate-800", SIZE_CLASSES[size] || SIZE_CLASSES.md, className)}>
            <AvatarImage
                src={imageSrc}
                alt={alt(name, "User avatar")}
                className="object-cover"
            />
            <AvatarFallback className={cn("bg-slate-800 text-white font-semibold", fallbackClassName)}>
                {getUserInitials(name)}
            </AvatarFallback>
        </Avatar>
    );
}

export default UserAvatar;
