export interface ChatHeaderProps {
    title: string;
    avatarUrl: string | null;
    subtitle?: string;
}

export function ChatHeader({ title, avatarUrl, subtitle }: ChatHeaderProps) {
    const initial = title.charAt(0).toUpperCase() || "?";

    return (
        <div className="flex items-center gap-3 w-full">
            {avatarUrl ? (
                <img
                    src={avatarUrl}
                    alt={title}
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                />
            ) : (
                <div className="w-9 h-9 rounded-full bg-slate-600 text-white flex items-center justify-center font-semibold text-sm shrink-0 select-none">
                    {initial}
                </div>
            )}
            <div className="flex flex-col min-w-0">
                <span className="font-semibold text-sm text-slate-900 truncate">
                    {title}
                </span>
                {subtitle && (
                    <span className="text-xs text-slate-500">
                        {subtitle}
                    </span>
                )}
            </div>
        </div>
    );
}
