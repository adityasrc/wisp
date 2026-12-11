import { Avatar } from "../../components/Avatar";

export interface ChatHeaderProps {
    userId: string;
    onBack: () => void;
    title: string;
    avatarUrl: string | null;
    onProfile?: () => void;
    subtitle?: string;
}

export function ChatHeader({ title, avatarUrl, subtitle, userId, onBack, onProfile }: ChatHeaderProps) {

    return (
        <div className="flex items-center gap-3 w-full">
            <button type="button" onClick={onBack} className="rounded border border-neutral-300 px-3 py-2 text-sm md:hidden">
                Back
            </button>
            <Avatar userId={userId} url={avatarUrl} />
            <div className="flex flex-col min-w-0">
                <button type="button" onClick={onProfile} disabled={!onProfile} className="truncate text-left text-sm font-semibold text-neutral-900 hover:underline">
                    {title}
                </button>
                {subtitle && (
                    <span className="text-xs text-slate-500">
                        {subtitle}
                    </span>
                )}
            </div>
        </div>
    );
}
