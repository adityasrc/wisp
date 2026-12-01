interface AvatarProps {
    name: string;
    url: string | null;
    size?: "sm" | "md";
}

export function Avatar({ name, url, size = "md" }: AvatarProps) {

    const sizeClasses = size === "sm" ? "w-8 h-8" : "w-9 h-9";

    const src = url || `https://api.dicebear.com/10.x/clay/svg?seed=${encodeURIComponent(name)}`;

    return (
        <img
            src={src}
            alt=""
            className={`${sizeClasses} rounded-full object-cover shrink-0 bg-slate-100`}
        />
    )
}