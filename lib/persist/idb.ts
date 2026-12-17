// A small key-value store on IndexedDB: the one browser storage that keeps Blobs in every browser
// we support, Safari included. Values come back as unknown; callers check them before use.

const DB_NAME = "datavue";
const STORE = "items";

let opening: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  // A failed open shouldn't stick: the next call tries again
  opening.catch(() => {
    opening = null;
  });
  return opening;
}

// Runs one request in its own transaction and resolves when the transaction is done, so a put
// is on disk before the next step relies on it
async function run<T>(
  mode: IDBTransactionMode,
  makeRequest: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = makeRequest(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

export function getItem(key: string): Promise<unknown> {
  return run("readonly", (store) => store.get(key));
}

export async function putItem(key: string, value: unknown): Promise<void> {
  await run("readwrite", (store) => store.put(value, key));
}

export async function deleteItem(key: string): Promise<void> {
  await run("readwrite", (store) => store.delete(key));
}

export async function keysWithPrefix(prefix: string): Promise<string[]> {
  const keys = await run("readonly", (store) => store.getAllKeys());
  const found: string[] = [];
  for (const key of keys) {
    if (typeof key === "string" && key.startsWith(prefix)) found.push(key);
  }
  return found;
}
