// empty locale array tells browser to use user's own region format
export function formatMessageTime(dateString: string): string {
    return new Date(dateString).toLocaleTimeString([], {
        hour12: true,
        hour: "2-digit",
        minute: "2-digit",
    });
}

// formats full month name for date dividers between messages
export function formatDateSeparator(dateString: string): string {
    return new Date(dateString).toLocaleDateString([], {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}

// toDateString strips hours and minutes so we only compare calendar days
export function isSameDay(dateStr1: string, dateStr2: string): boolean {
    return new Date(dateStr1).toDateString() === new Date(dateStr2).toDateString();
}
