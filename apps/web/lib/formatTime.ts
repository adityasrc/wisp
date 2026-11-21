export function formatMessageTime(dateString: string): string {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
        return "";
    }
    return date.toLocaleString([], {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export function formatDateSeparator(dateString: string): string {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
        return "";
    }
    return date.toLocaleDateString([], {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}

export function isSameDay(dateStr1: string, dateStr2: string): boolean {
    const d1 = new Date(dateStr1);
    const d2 = new Date(dateStr2);
    if (isNaN(d1.getTime()) || isNaN(d2.getTime())) {
        return false;
    }
    return (
        d1.getFullYear() === d2.getFullYear() &&
        d1.getMonth() === d2.getMonth() &&
        d1.getDate() === d2.getDate()
    );
}
