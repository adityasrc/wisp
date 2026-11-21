import { formatDateSeparator } from "../../../lib/formatTime";

interface DateSeparatorProps {
    dateString: string;
}

export function DateSeparator({ dateString }: DateSeparatorProps) {
    const label = formatDateSeparator(dateString);
    if (!label) return null;

    return (
        <div className="flex items-center my-4 px-2 select-none">
            <div className="flex-1 border-t border-slate-300"></div>
            <span className="px-3 text-xs font-medium text-slate-500">
                {label}
            </span>
            <div className="flex-1 border-t border-slate-300"></div>
        </div>
    );
}

