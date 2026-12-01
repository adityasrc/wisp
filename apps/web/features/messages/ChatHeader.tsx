import { Avatar } from "../../components/Avatar";

export interface ChatHeaderProps {
    title: string;
    avatarUrl: string | null;
    subtitle?: string;
}

export function ChatHeader({ title, avatarUrl, subtitle }: ChatHeaderProps) {

    return (
        <div className="flex items-center gap-3 w-full">
            <Avatar name={title} url={avatarUrl} />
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
