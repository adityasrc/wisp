import { useEffect, useRef, useState } from "react";
import { Avatar } from "../../components/Avatar";
import { apiClient } from "../../lib/apiClient";
import type { IncomingRequest, PublicProfile, UserProfile } from "../../lib/types";

interface ProfileDialogProps {
    user: UserProfile;
    profileId: string;
    onSave: (profile: UserProfile) => void;
    onClose: () => void;
    requests: IncomingRequest[];
}

const relationshipLabels = {
    self: "Your profile",
    connected: "Connected",
    incoming: "Incoming chat request",
    outgoing: "Request sent",
    none: "No chat request",
};

export function ProfileDialog({ user, profileId, onSave, onClose, requests }: ProfileDialogProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    const isMine = user.id === profileId;
    const [username, setUsername] = useState(user.username);
    const [bio, setBio] = useState(user.bio ?? "");
    const [profile, setProfile] = useState<PublicProfile | null>(null);
    const [feedback, setFeedback] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const element = dialog.current;
        element?.showModal();
        return () => element?.close();
    }, []);

    useEffect(() => {
        if (isMine) return;
        let active = true;
        apiClient<{ user: PublicProfile }>(`/api/v1/users/${profileId}`)
            .then(data => {
                if (active) {
                    setProfile(data.user);
                    setFeedback("");
                }
            })
            .catch(() => {
                if (active) setFeedback("Could not load this profile.");
            });
        return () => { active = false; };
    }, [isMine, profileId, requests]);

    async function save(field: "username" | "bio") {
        setSaving(true);
        setFeedback("");
        try {
            const value = field === "username" ? username : bio;
            const data = await apiClient<{ user: UserProfile }>(`/api/v1/users/me/${field}`, {
                method: "PATCH",
                body: JSON.stringify({ [field]: value }),
            });
            onSave(data.user);
            if (field === "username") setUsername(data.user.username);
            else setBio(data.user.bio ?? "");
            setFeedback(field === "username" ? "Username updated." : "Bio updated.");
        } catch (err) {
            setFeedback(err instanceof Error ? err.message : "Could not save profile.");
        } finally {
            setSaving(false);
        }
    }

    return (
        <dialog ref={dialog} onCancel={onClose} aria-labelledby="profile-title" className="fixed inset-0 m-auto w-80 max-w-full rounded-lg border border-neutral-300 bg-white p-5 text-sm backdrop:bg-neutral-900/30">
            <div className="mb-4 flex items-center justify-between">
                <h2 id="profile-title" className="font-semibold">{isMine ? "Profile settings" : "Profile"}</h2>
                <button onClick={onClose} className="underline">Close</button>
            </div>
            {isMine && (
                <div className="space-y-4">
                    <div>
                        <label htmlFor="profile-username">Username</label>
                        <input id="profile-username" value={username} maxLength={20} onChange={e => setUsername(e.target.value)} className="my-1 block w-full rounded border p-2" />
                        <p className="mb-1 text-xs text-neutral-600">You can reserve one previous username for 14 days.</p>
                        <button disabled={saving || username === user.username} onClick={() => save("username")} className="underline disabled:opacity-50">Save username</button>
                    </div>
                    <div>
                        <label htmlFor="profile-bio">Bio</label>
                        <textarea id="profile-bio" value={bio} maxLength={280} onChange={e => setBio(e.target.value)} className="my-1 block w-full rounded border p-2" />
                        <button disabled={saving || bio === (user.bio ?? "")} onClick={() => save("bio")} className="underline disabled:opacity-50">Save bio</button>
                    </div>
                </div>
            )}
            {!isMine && profile && (
                <div className="space-y-2">
                    <Avatar userId={profile.id} url={profile.avatarUrl} />
                    <p className="font-medium">@{profile.username}</p>
                    <p className="whitespace-pre-wrap break-words">{profile.bio || "No bio yet."}</p>
                    <p className="text-xs text-neutral-600">{relationshipLabels[profile.relationship]}</p>
                </div>
            )}
            {!isMine && !profile && !feedback && <p>Loading profile…</p>}
            <p role="status" className="mt-2">{feedback}</p>
        </dialog>
    );
}
