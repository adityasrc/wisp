import { useEffect, useState } from "react";
import { apiClient } from "../../lib/apiClient";

interface SearchResult {
    id: string;
    username: string;
}

interface UserSearchProps {
    socket: WebSocket | null;
}

export function UserSearch({ socket }: UserSearchProps) {
    const [searchQuery, setSearchQuery] = useState<string>("");
    const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
    const [sentUsernames, setSentUsernames] = useState<string[]>([]);

    // debounced user search to prevent hitting api on every single keystroke
    useEffect(() => {
        const searchUsers = async () => {
            try {
                if (searchQuery.length > 2) {
                    const data = await apiClient<{ users: SearchResult[] }>(`/api/v1/users/search?q=${searchQuery}`);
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

    // send friend request through websocket so receiver gets real-time notification
    const handleSendRequest = (username: string) => {
        if (!socket) return;

        socket.send(
            JSON.stringify({
                type: "request:send",
                payload: {
                    username,
                    message: "Hi!",
                },
            })
        );
        setSentUsernames((prev) => [...prev, username]);
    };

    function renderSearchResults() {
        if (searchQuery.length <= 2) return null;
        if (searchResults.length === 0) return "No results found";

        return searchResults.map((user) => {
            const isSent = sentUsernames.includes(user.username);
            let label = "Say Hi";
            if (!socket) {
                label = "Connecting...";
            } else if (isSent) {
                label = "Sent ✓";
            }

            return (
                <div key={user.id}>
                    <div>{user.username}</div>
                    <button disabled={!socket || isSent} onClick={() => handleSendRequest(user.username)}>
                        {label}
                    </button>
                </div>
            );
        });
    }

    return (
        <div>
            <input
                type="text"
                aria-label="Search users"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find someone talk to"
            />
            <br />
            {renderSearchResults()}
            <br />
        </div>
    );
}
