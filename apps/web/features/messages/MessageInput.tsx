import type { MessageLifespan } from "../../lib/types";

interface MessageInputProps {
    lifespan: MessageLifespan;
    onLifespanChange: (value: MessageLifespan) => void;
    value: string;
    onChange: (val: string) => void;
    onSend: (text: string) => void;
}

export function MessageInput({ value, onChange, onSend, lifespan, onLifespanChange }: MessageInputProps) {
    const trimmedValue = value.trim();
    const canSend = trimmedValue.length > 0;

    const handleSubmit = (e: React.SubmitEvent) => {

        e.preventDefault();

        if (!canSend) {
            return;
        }
        onSend(trimmedValue);
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="flex flex-wrap items-center bg-slate-100 rounded-lg px-3 py-2 border border-slate-200"
        >
            <select
                aria-label="Message lifespan"
                value={lifespan}
                onChange={(event) => onLifespanChange(event.target.value === "SENSITIVE" ? "SENSITIVE" : "NORMAL")}
                className="mr-2 rounded border border-neutral-300 bg-white px-1 py-1 text-xs"
            >
                <option value="NORMAL">Normal</option>
                <option value="SENSITIVE">Sensitive · 5 min</option>
            </select>
            <input
                type="text"
                maxLength={2000}
                aria-describedby={value.length >= 1800 ? "message-length" : undefined}

                aria-label="Chat message input"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder="Type a message..."
                className="min-w-0 flex-1 bg-transparent border-none outline-none text-sm text-slate-900 placeholder:text-slate-400"
            />
            <button
                type="submit"
                disabled={!canSend}
                className={`ml-2 px-3 py-1 rounded text-xs font-medium transition-colors ${
                    canSend
                        ? "bg-slate-900 text-white cursor-pointer"
                        : "bg-slate-300 text-slate-500 cursor-not-allowed"
                }`}
            >
                Send
            </button>
            {value.length >= 1800 && (
                <p id="message-length" className="mt-1 w-full text-right text-xs text-neutral-600">
                    {value.length} / 2000 characters
                </p>
            )}
        </form>
    );
}
