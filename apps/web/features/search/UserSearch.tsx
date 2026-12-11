import { useEffect, useState } from "react";
import { apiClient } from "../../lib/apiClient";

interface SearchResult {
    id: string;
    username: string;
}

interface UserSearchProps {
    disabled: boolean;
    connectedIds: string[];
    sentIds: string[];
    onSend: (username: string) => void;
    onProfile: (id: string) => void;
}

export function UserSearch({ disabled, connectedIds, sentIds, onSend, onProfile }: UserSearchProps) {
    const [searchQuery, setSearchQuery] = useState<string>("");
    const [searchResults, setSearchResults] = useState<SearchResult[]>([]);


    // debounced user search to prevent hitting api on every single keystroke
    useEffect(() => {
        const searchUsers = async () => {
            try {
                if (searchQuery.length > 2) {
                    const data = await apiClient<{ users: SearchResult[] }>(`/api/v1/users/search?q=${encodeURIComponent(searchQuery)}`);
                    setSearchResults(data.users || []);
                } else {
                    setSearchResults([]);
                }
            } catch (err) {
                console.error("Search failed", err);
            }
        };

        const timer = setTimeout(() => {
            searchUsers();
        }, 400);

        return () => clearTimeout(timer);
    }, [searchQuery]);

    function renderSearchResults() {
        if (searchQuery.length <= 2) return null;
        if (searchResults.length === 0) return "No results found";

        return searchResults.map((user) => {
            const connected = connectedIds.includes(user.id);
            const isSent = sentIds.includes(user.id);
            let label = "Say Hi";
            if (connected) {
                label = "Connected";
            } else if (isSent) {
                label = "Sent ✓";
            }

            return (
                <div key={user.id} className="flex items-center justify-between gap-2">
                    <button className="underline" onClick={() => onProfile(user.id)}>@{user.username}</button>
                    <button className="rounded border border-neutral-300 px-2 py-1 disabled:opacity-60" disabled={disabled || isSent || connected} onClick={() => onSend(user.username)}>
                        {label}
                    </button>
                </div>
            );
        });
    }

    return (
        <div className="my-3 space-y-2 text-sm">
            <input
                className="w-full rounded border border-neutral-300 px-3 py-2"
                type="text"
                aria-label="Search users"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find someone to talk to"
            />
            {renderSearchResults()}
        </div>
    );
}
