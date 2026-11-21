// understood
interface MessageInputProps {
    value: string;
    onChange: (val: string) => void;
    onSend: (text: string) => void;
}

export function MessageInput({ value, onChange, onSend }: MessageInputProps) {
    const trimmedValue = value.trim();
    const canSend = trimmedValue.length > 0;
    // child manages form submit lifecycle so parent never needs to touch preventDefault
    const handleSubmit = (e: React.SubmitEvent) => {
        // prevents page refresh (reload)
        e.preventDefault();
        // prevent sending empty or whitespace-only messages
        if (!canSend) {
            return;
        }
        onSend(trimmedValue);
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="flex items-center bg-slate-100 rounded-lg px-3 py-2 border border-slate-200"
        >
            <input
                type="text"
                // screen reader accessibility
                aria-label="Chat message input"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 bg-transparent border-none outline-none text-sm text-slate-900 placeholder:text-slate-400"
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
        </form>
    );
}
