import assert from "node:assert/strict";
import test from "node:test";
import { mergeMessages } from "./mergeMessages.ts";

function message(id, second, fields = {}) {
    const createdAt = new Date(second * 1000).toISOString();
    return { id, senderId: "alice", createdAt, updatedAt: createdAt, ...fields };
}

test("a history refresh keeps older pages and live arrivals and confirms drafts once", () => {
    const older = message("older", 1);
    const draft = message("draft", 2, { status: "sending" });
    const confirmed = message("saved", 3, { clientMessageId: draft.id });
    const live = message("live", 4);
    const refreshed = mergeMessages([older, draft, live], [confirmed, older]);
    assert.deepEqual(refreshed, [older, confirmed, live]);
    assert.deepEqual(mergeMessages(refreshed, [confirmed]), refreshed);
});

test("another sender's confirmation keeps the local draft", () => {
    const draft = message("draft", 1, { status: "sending" });
    const partner = message("partner-message", 2, { senderId: "bob", clientMessageId: draft.id });
    assert.deepEqual(mergeMessages([draft], [partner]), [draft, partner]);
});

test("stale history cannot undo a live edit or restore an expired message", () => {
    const original = message("edited", 1, { content: "before" });
    const edited = { ...original, content: "after", updatedAt: new Date(2000).toISOString() };
    const expired = message("expired", 2, { expiresAt: new Date(3000).toISOString() });
    assert.deepEqual(mergeMessages([edited], [original, expired]), [edited]);
});
