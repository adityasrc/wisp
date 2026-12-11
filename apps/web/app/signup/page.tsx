"use client";
import { useState } from "react";
import Link from "next/link";
import { apiClient } from "../../lib/apiClient";
import { useRouter } from "next/navigation";

export default function Signup() {
    const router = useRouter();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
        setLoading(true);
        setError("");
        e.preventDefault();

        try {
            await apiClient("/api/v1/auth/register", {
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
        <>
            <div>Signup Page</div>
            <br />

            <form onSubmit={handleSubmit}>
                <label htmlFor="username">Enter your username</label>
                <br />
                <input
                    id="username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="ankurkashyap"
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
                    placeholder="********"
                />
                <br />
                <br />
                {error && <p>{error}</p>}
                <button type="submit" disabled={loading}>
                    {loading ? "Creating Account..." : "Sign up"}
                </button>
                <p><Link className="underline" href="/login">Log in</Link></p>
            </form>
        </>
    );
}
