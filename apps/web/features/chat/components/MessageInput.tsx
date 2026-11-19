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
        <form onSubmit={handleSubmit}>
            <input
                type="text"
                // screen reader accessibility
                aria-label="Chat message input"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder="Type a message..."
            />
            <button type="submit" disabled={!canSend}>Send</button>
        </form>
    );
}
