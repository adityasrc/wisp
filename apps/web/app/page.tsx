import Link from "next/link";

export default function Home() {
    return (
        <main className="mx-auto max-w-lg px-6 py-16 text-neutral-900">
            <h1 className="text-3xl font-semibold">Wisp</h1>
            <nav className="mt-6 flex gap-5 text-sm underline">
                <Link href="/login">Log in</Link>
                <Link href="/signup">Sign up</Link>
                <Link href="/chats">Open chats</Link>
            </nav>
        </main>
    );
}
