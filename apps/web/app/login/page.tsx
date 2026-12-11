"use client";
import { useState } from "react";
import Link from "next/link";
import { apiClient } from "../../lib/apiClient";
import { useRouter } from "next/navigation";

export default function Login() {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const router = useRouter();

    const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
        setLoading(true);
        setError("");
        e.preventDefault();

        try {
            await apiClient("/api/v1/auth/login", {
                method: "POST",
                body: JSON.stringify({ username, password }),
            });
            router.push("/chats");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Something went wrong");
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit}>
            <label htmlFor="username">Enter your username</label>
            <br />
            <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="your-username"
            />
            <br />
            <br />
            <label htmlFor="password">Enter your password</label>
            <br />
            <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="your-password"
            />
            <br />
            <br />
            {error && <p>{error}</p>}
            <button type="submit" disabled={loading}>
                {loading ? "Logging in..." : "Log in"}
            </button>
            <p><Link className="underline" href="/signup">Create an account</Link></p>
        </form>
    );
}
