import type { ChatMessage } from "./types";

const DB_NAME = "wisp-db";
const STORE_NAME = "outbox";
const DB_VERSION = 1;

// opens the browser indexeddb and creates the outbox store on first run
function openOutboxDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: "id" });
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// shared write transaction helper so save and remove wait until data is safely on disk
async function runOutboxWrite(action: (store: IDBObjectStore) => void): Promise<void> {
    if (typeof window === "undefined") {
        return;
    }

    const db = await openOutboxDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        action(store);

        tx.oncomplete = () => {
            db.close();
            resolve();
        };
        tx.onerror = () => {
            db.close();
            reject(tx.error);
        };
    });
}

export async function saveQueuedMessage(message: ChatMessage): Promise<void> {
    await runOutboxWrite((store) => {
        store.put(message);
    });
}

export async function removeQueuedMessage(tempId: string): Promise<void> {
    await runOutboxWrite((store) => {
        store.delete(tempId);
    });
}

export async function getQueuedMessages(userId: string): Promise<ChatMessage[]> {
    if (typeof window === "undefined") {
        return [];
    }

    const db = await openOutboxDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const request = store.getAll();
        const queued: ChatMessage[] = [];

        request.onsuccess = () => {
            for (const message of request.result as ChatMessage[]) {
                if (message.expiresAt && Date.parse(message.expiresAt) <= Date.now()) {
                    store.delete(message.id);
                } else if (message.senderId === userId) {
                    queued.push(message);
                }
            }
        };
        tx.oncomplete = () => {
            db.close();
            queued.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
            resolve(queued);
        };
        tx.onabort = () => {
            db.close();
            reject(tx.error);
        };
    });
}
