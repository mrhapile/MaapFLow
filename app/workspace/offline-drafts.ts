import type { CaptureContext, Mutation } from "./draft-review";

export type LocalCapture = CaptureContext & {
  source: "typed" | "wispr";
  transcript: string;
  allowAi: boolean;
  idempotencyKey: string;
};

export type LocalCorrection = {
  draftId: string;
  projectId: string;
  mutation: Extract<Mutation, { action: "correct" }>;
};

type Slots = { capture: LocalCapture; correction: LocalCorrection };

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("maapflow-drafts", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("drafts");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Local draft storage is blocked by another tab."));
  });
}

async function transaction<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("drafts", mode);
      const request = operation(tx.objectStore("drafts"));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export function readLocal<K extends keyof Slots>(account: string, slot: K): Promise<Slots[K] | undefined> {
  return transaction("readonly", (store) => store.get([account, slot]));
}

export function writeLocal<K extends keyof Slots>(account: string, slot: K, value: Slots[K] | null) {
  return value
    ? transaction("readwrite", (store) => store.put(value, [account, slot]))
    : transaction("readwrite", (store) => store.delete([account, slot]));
}
